import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  StyleSheet,
} from "react-native";
import logger from "../utils/logger";
import Animated, { FadeInDown, LinearTransition } from "../lib/motion";
import { useState, useCallback } from "react";
import { useRouter, useFocusEffect } from "expo-router";
import { BalanceHero } from "../components/ui/BalanceHero";
import { TendenciaCard } from "../components/ui/TendenciaCard";
import { ResumenMensual } from "../components/ui/ResumenMensual";
import { Button } from "../components/ui/Button";
import { Badge } from "../components/ui/Badge";
import { EmptyState } from "../components/ui/EmptyState";
import { SkeletonCard } from "../components/ui/Skeleton";
import { Icon } from "../components/ui/Icon";
import { useToast } from "../components/ui/Toast";
import {
  getBalance,
  getTransactions,
  getPendingOfferings,
  validarOfrenda,
  rechazarOfrenda,
} from "../../services/api/subaseQuerrys/financeQueries";
import {
  getMonthlyFinance,
  getMonthlyFinanceAll,
} from "../../services/api/subaseQuerrys/offeringsQueries";
import { useAuth } from "../auth/AuthContext";
import { useTheme } from "../theme/ThemeProvider";
import { formatearMonto, nombreMes, capitalizar } from "../utils/format";
import { triggerHaptic, HAPTIC } from "../utils/haptics";
import { useCachedQuery } from "../hooks/useCachedQuery";

const formatearFechaCorta = (fecha) => {
  if (!fecha) return "";
  const [, mes, dia] = fecha.split("-");
  return `${dia}/${mes}`;
};

const fechaLocal = (d) => {
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// Etiqueta amigable para el encabezado de grupo de movimientos.
const etiquetaDia = (fecha) => {
  if (!fecha) return "Sin fecha";
  const hoy = new Date();
  const ayer = new Date(hoy);
  ayer.setDate(ayer.getDate() - 1);
  if (fecha === fechaLocal(hoy)) return "Hoy";
  if (fecha === fechaLocal(ayer)) return "Ayer";
  return capitalizar(nombreMes(fecha, { day: "numeric", month: "long" }));
};

// Agrupa transacciones consecutivas por fecha (la lista ya viene ordenada).
const agruparPorFecha = (txs) => {
  const grupos = [];
  txs.forEach((t) => {
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.fecha === t.tx_date) ultimo.items.push(t);
    else grupos.push({ fecha: t.tx_date, items: [t] });
  });
  return grupos;
};

// Fetchers estables a nivel de módulo para la caché global.
async function fetchResumenFinanzas() {
  const [bal, mensual, pendientes, todosMeses] = await Promise.all([
    getBalance(),
    getMonthlyFinance(),
    getPendingOfferings(),
    getMonthlyFinanceAll(),
  ]);
  return { bal, mensual, pendientes, todosMeses };
}

async function fetchPrimerasTransacciones() {
  return getTransactions({ limit: 30, offset: 0 });
}

export function FinanzasScreen() {
  const router = useRouter();
  const toast = useToast();
  const { colors, spacing, typography } = useTheme();
  const { profile } = useAuth();
  const canWrite = ["admin", "tesorero"].includes(profile?.role);
  const esTesorero = canWrite;

  const [balance, setBalance] = useState({
    ingresos: 0,
    egresos: 0,
    balance: 0,
    saldoPorConfirmar: 0,
  });
  const [mes, setMes] = useState(null);
  const [meses, setMeses] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [pendingOfferings, setPendingOfferings] = useState([]);
  const [accionandoId, setAccionandoId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);

  // Caché global: el resumen (balance + mensual + pendientes + meses) se
  // comparte entre montajes y se invalida al mutar transacciones/ofrendas.
  const getResumen = useCachedQuery(
    "finance:resumen",
    fetchResumenFinanzas,
    300_000,
  );
  const getPrimerPagTx = useCachedQuery(
    "finance:tx:0",
    fetchPrimerasTransacciones,
    300_000,
  );

  const loadData = useCallback(
    async (resetPage = false) => {
      try {
        setLoading(true);
        const currentPage = resetPage ? 0 : page;
        const resumen = await getResumen(resetPage);
        const txs =
          currentPage === 0
            ? await getPrimerPagTx(resetPage)
            : await getTransactions({ limit: 30, offset: currentPage * 30 });
        const { bal, mensual, pendientes, todosMeses } = resumen;
        setBalance(bal);
        setMes(mensual);
        setTransactions((prev) => {
          if (resetPage) return txs;
          const ids = new Set(prev.map((t) => t.id));
          const nuevos = txs.filter((t) => !ids.has(t.id));
          return [...prev, ...nuevos];
        });
        setPendingOfferings(pendientes);
        setMeses(todosMeses);
        setHasMore(txs.length === 30);
        if (resetPage) setPage(0);
      } catch (error) {
        logger.error("Error cargando finanzas:", error);
      } finally {
        setLoading(false);
      }
    },
    [page, getResumen, getPrimerPagTx],
  );

  const onRefresh = useCallback(async () => {
    try {
      setRefreshing(true);
      setPage(0);
      setHasMore(true);
      await loadData(true);
    } finally {
      setRefreshing(false);
    }
  }, [loadData]);

  const loadMore = useCallback(async () => {
    if (!hasMore || loading) return;
    const nextPage = page + 1;
    setPage(nextPage);
    try {
      const txs = await getTransactions({ limit: 30, offset: nextPage * 30 });
      setTransactions((prev) => {
        const ids = new Set(prev.map((t) => t.id));
        const nuevos = txs.filter((t) => !ids.has(t.id));
        return [...prev, ...nuevos];
      });
      setHasMore(txs.length === 30);
    } catch (error) {
      logger.error("Error cargando más transacciones:", error);
    }
  }, [page, hasMore, loading]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  const accion = async (id, esValidacion) => {
    if (accionandoId) return;
    try {
      setAccionandoId(id);
      if (esValidacion) await validarOfrenda(id);
      else await rechazarOfrenda(id);
      triggerHaptic(esValidacion ? HAPTIC.success : HAPTIC.warning);
      setPendingOfferings((prev) => prev.filter((o) => o.id !== id));
      toast.success(
        esValidacion ? "Ofrenda validada correctamente." : "Ofrenda rechazada.",
      );
    } catch (error) {
      triggerHaptic(HAPTIC.error);
      logger.error("Error en validación de ofrenda:", error);
      toast.error("No se pudo procesar la ofrenda.");
    } finally {
      setAccionandoId(null);
    }
  };

  const totalPendiente = pendingOfferings.reduce(
    (acc, o) => acc + (Number(o.amount) || 0),
    0,
  );

  if (loading) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.background,
          padding: spacing.screen,
        }}
      >
        <SkeletonCard lines={2} />
        <SkeletonCard lines={3} />
        <SkeletonCard lines={3} />
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{
        padding: spacing.screen,
        paddingBottom: 40,
        gap: spacing.xl,
      }}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      <Animated.View entering={FadeInDown.duration(320)}>
        <BalanceHero
          balance={balance.balance}
          ingresosMes={mes?.ingresos}
          egresosMes={mes?.egresos}
          mesLabel={nombreMes(mes?.mes)}
          saldoPorConfirmar={balance.saldoPorConfirmar}
          pendingCount={pendingOfferings.length}
        />
      </Animated.View>

      {meses.length >= 2 && (
        <Animated.View entering={FadeInDown.duration(320).delay(60)}>
          <TendenciaCard meses={meses} />
        </Animated.View>
      )}

      {canWrite && (
        <Animated.View entering={FadeInDown.duration(320).delay(80)}>
          <Button
            label="NUEVO MOVIMIENTO"
            leftIcon="plus"
            onPress={() => router.push("/nuevaTransaccion")}
            variant="secondary"
            fullWidth
          />
        </Animated.View>
      )}

      {esTesorero && (
        <Animated.View
          entering={FadeInDown.duration(320).delay(140)}
          style={{ gap: spacing.md }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Text style={[styles.sectionTitle(colors), typography.caption]}>
              Ofrendas por validar
            </Text>
            {pendingOfferings.length > 0 && (
              <Badge
                label={`${pendingOfferings.length}`}
                variant="warning"
                size="sm"
                dot
              />
            )}
          </View>

          {pendingOfferings.length === 0 ? (
            <EmptyState
              icon="checkmark.circle.fill"
              title="Todo al día"
              description="No hay ofrendas pendientes de validación."
              style={{ paddingVertical: spacing.xl }}
            />
          ) : (
            <>
              <Text
                maxFontSizeMultiplier={1.3}
                style={styles.totalPendiente(colors)}
              >
                {`Total pendiente: ${formatearMonto(totalPendiente)} en ${pendingOfferings.length} ${
                  pendingOfferings.length === 1 ? "ofrenda" : "ofrendas"
                }`}
              </Text>
              {pendingOfferings.map((o, i) => (
                <Animated.View
                  key={o.id}
                  entering={FadeInDown.duration(260).delay(i * 60)}
                  layout={LinearTransition.springify().damping(20)}
                  style={styles.pendingCard(colors)}
                >
                  <View
                    style={{ flexDirection: "row", alignItems: "flex-start" }}
                  >
                    <View style={styles.pendingAvatar(colors)}>
                      <Icon
                        name="church.fill"
                        size={18}
                        color={colors.warning}
                      />
                    </View>
                    <View style={{ flex: 1, marginHorizontal: 12 }}>
                      <Text
                        numberOfLines={1}
                        maxFontSizeMultiplier={1.3}
                        style={{
                          fontWeight: "700",
                          fontSize: 15,
                          color: colors.textPrimary,
                        }}
                      >
                        {o.session?.class_name || o.category_name}
                      </Text>
                      <Text
                        maxFontSizeMultiplier={1.3}
                        style={{
                          color: colors.textSecondary,
                          fontSize: 12.5,
                          marginTop: 2,
                        }}
                      >
                        {o.session
                          ? `${formatearFechaCorta(o.session.session_date)} · ${o.session.presentes}/${o.session.matriculados} presentes`
                          : formatearFechaCorta(o.tx_date)}
                      </Text>
                      <Badge
                        label={o.method || "—"}
                        variant="neutral"
                        size="sm"
                        style={{ marginTop: 6 }}
                      />
                    </View>
                    <Text
                      style={{
                        fontWeight: "800",
                        fontSize: 16,
                        color: colors.warning,
                        fontVariant: ["tabular-nums"],
                      }}
                    >
                      {formatearMonto(o.amount)}
                    </Text>
                  </View>
                  <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
                    <Button
                      label="VALIDAR"
                      onPress={() => accion(o.id, true)}
                      loading={accionandoId === o.id}
                      disabled={!!accionandoId && accionandoId !== o.id}
                      leftIcon="checkmark"
                      size="sm"
                      fullWidth
                    />
                    <Button
                      label="RECHAZAR"
                      onPress={() => accion(o.id, false)}
                      disabled={!!accionandoId}
                      variant="destructive"
                      leftIcon="xmark"
                      size="sm"
                      fullWidth
                    />
                  </View>
                </Animated.View>
              ))}
            </>
          )}
        </Animated.View>
      )}

      <Animated.View
        entering={FadeInDown.duration(320).delay(200)}
        style={{ gap: spacing.md }}
      >
        <Text style={[styles.sectionTitle(colors), typography.caption]}>
          Resumen mensual
        </Text>
        {meses.length === 0 ? (
          <EmptyState
            icon="chart.bar.fill"
            title="Sin movimientos"
            description="Aún no hay movimientos registrados."
            style={{ paddingVertical: spacing.xl }}
          />
        ) : (
          <ResumenMensual meses={meses} />
        )}
      </Animated.View>

      <Animated.View
        entering={FadeInDown.duration(320).delay(260)}
        style={{ gap: spacing.md }}
      >
        <Text style={[styles.sectionTitle(colors), typography.caption]}>
          Movimientos recientes
        </Text>

        {transactions.length === 0 ? (
          <EmptyState
            icon="doc.text"
            title="Sin movimientos recientes"
            description="Los ingresos y egresos aparecerán aquí."
            style={{ paddingVertical: spacing.xl }}
          />
        ) : (
          agruparPorFecha(transactions).map((g, gi) => (
            <View
              key={g.fecha || `sin-fecha-${gi}`}
              style={{ gap: spacing.sm }}
            >
              <View style={styles.dateChip(colors)}>
                <Icon name="calendar" size={12} color={colors.textTertiary} />
                <Text
                  maxFontSizeMultiplier={1.2}
                  style={styles.dateChipText(colors)}
                >
                  {etiquetaDia(g.fecha)}
                </Text>
              </View>
              {g.items.map((t, i) => {
                const esIngreso = t.type === "ingreso";
                return (
                  <Animated.View
                    key={t.id}
                    entering={FadeInDown.duration(240).delay(
                      Math.min(i, 6) * 50,
                    )}
                    style={[styles.rowCard(colors), { paddingVertical: 12 }]}
                  >
                    <View
                      style={[
                        styles.txIcon,
                        {
                          backgroundColor: esIngreso
                            ? colors.successLight
                            : colors.errorLight,
                        },
                      ]}
                    >
                      <Icon
                        name={
                          esIngreso
                            ? "arrow.trending.up"
                            : "arrow.trending.down"
                        }
                        size={18}
                        color={esIngreso ? colors.success : colors.error}
                      />
                    </View>
                    <View style={{ flex: 1, marginHorizontal: 12 }}>
                      <Text
                        numberOfLines={1}
                        maxFontSizeMultiplier={1.3}
                        style={{
                          fontWeight: "700",
                          fontSize: 14.5,
                          color: colors.textPrimary,
                        }}
                      >
                        {t.category_name}
                      </Text>
                      <Text
                        numberOfLines={1}
                        maxFontSizeMultiplier={1.3}
                        style={{ color: colors.textSecondary, fontSize: 12.5 }}
                      >
                        {t.description || "Sin descripción"}
                      </Text>
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 8,
                          marginTop: 6,
                        }}
                      >
                        <Badge
                          label={t.method || "—"}
                          variant="neutral"
                          size="sm"
                        />
                        {t.receipt_url && (
                          <View
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              gap: 4,
                            }}
                          >
                            <Icon
                              name="doc.text"
                              size={11}
                              color={colors.textTertiary}
                            />
                            <Text
                              maxFontSizeMultiplier={1.2}
                              style={{
                                color: colors.textTertiary,
                                fontSize: 11,
                              }}
                            >
                              Comprobante
                            </Text>
                          </View>
                        )}
                      </View>
                    </View>
                    <View
                      style={[
                        styles.montoPill,
                        {
                          backgroundColor: esIngreso
                            ? colors.successLight
                            : colors.errorLight,
                        },
                      ]}
                    >
                      <Text
                        maxFontSizeMultiplier={1.2}
                        style={{
                          fontWeight: "800",
                          fontSize: 13.5,
                          fontVariant: ["tabular-nums"],
                          color: esIngreso ? colors.success : colors.error,
                        }}
                      >
                        {esIngreso ? "+" : "–"}
                        {formatearMonto(t.amount)}
                      </Text>
                    </View>
                  </Animated.View>
                );
              })}
            </View>
          ))
        )}
        {hasMore && transactions.length > 0 && !loading && (
          <Button
            label="CARGAR MÁS"
            onPress={loadMore}
            variant="secondary"
            size="sm"
            fullWidth
            style={{ marginTop: spacing.md }}
          />
        )}
      </Animated.View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  sectionTitle: (colors) => ({
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 1,
    textTransform: "uppercase",
    color: colors.textTertiary,
  }),
  pendingCard: (colors) => ({
    backgroundColor: colors.warningLight,
    borderRadius: 18,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: "rgba(245,158,11,0.35)",
    padding: 16,
    boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
  }),
  totalPendiente: (colors) => ({
    fontSize: 12.5,
    fontWeight: "600",
    color: colors.textSecondary,
  }),
  pendingAvatar: (colors) => ({
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  }),
  dateChip: (colors) => ({
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.surfaceVariant,
    borderRadius: 999,
    paddingVertical: 4,
    paddingHorizontal: 10,
    marginTop: 4,
  }),
  dateChipText: (colors) => ({
    fontSize: 11.5,
    fontWeight: "700",
    color: colors.textSecondary,
  }),
  montoPill: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 999,
  },
  rowCard: (colors) => ({
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  }),
  txIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
});
