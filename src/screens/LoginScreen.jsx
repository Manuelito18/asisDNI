import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  Keyboard,
  TouchableWithoutFeedback,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { Image } from "expo-image";
import Animated, { ZoomIn, FadeInDown, FadeInUp } from "../lib/motion";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import * as LocalAuthentication from "expo-local-authentication";
import * as SecureStore from "expo-secure-store";
import { useAuthState, useAuthActions } from "../auth/AuthContext";
import { InputLogin } from "../components/ui/InputLogin";
import { Button } from "../components/ui/Button";
import { useToast } from "../components/ui/Toast";

export function LoginScreen() {
  const router = useRouter();
  const { session } = useAuthState();
  const { signIn } = useAuthActions();
  const toast = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [hasBiometrics, setHasBiometrics] = useState(false);
  const [biometricLabel, setBiometricLabel] = useState("");

  useEffect(() => {
    (async () => {
      try {
        // SEC-03: expo-local-authentication no soporta web. El check silencioso
        // falla gracefully en web y deja hasBiometrics=false (botón no se muestra).
        const compatible = await LocalAuthentication.hasHardwareAsync();
        const enrolled = await LocalAuthentication.isEnrolledAsync();
        if (compatible && enrolled) {
          const types =
            await LocalAuthentication.supportedAuthenticationTypesAsync();
          const label = types.includes(
            LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION,
          )
            ? "Face ID"
            : "Huella digital";
          setBiometricLabel(label);
          setHasBiometrics(true);
        }
      } catch {
        // Silencioso — biometría es feature opcional
      }
    })();
  }, []);

  useEffect(() => {
    if (session) router.replace("/");
  }, [session, router]);

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      toast.warning("Ingresa tu correo y contraseña.");
      return;
    }
    try {
      setLoading(true);
      await signIn(email, password);
      // Guardar credenciales para biometría
      await SecureStore.setItemAsync("biometric_email", email.trim());
      await SecureStore.setItemAsync("biometric_password", password);
    } catch (error) {
      toast.error(
        error.message || "Revisa tus credenciales e inténtalo de nuevo.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleBiometricLogin = async () => {
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: "Autenticación biométrica",
        cancelLabel: "Usar contraseña",
        disableDeviceFallback: false,
      });
      if (!result.success) return;

      const savedEmail = await SecureStore.getItemAsync("biometric_email");
      const savedPassword =
        await SecureStore.getItemAsync("biometric_password");
      if (!savedEmail || !savedPassword) {
        toast.warning(
          "No hay credenciales guardadas. Inicia sesión manualmente.",
        );
        return;
      }
      setLoading(true);
      await signIn(savedEmail, savedPassword);
    } catch (error) {
      toast.error(
        "Error con biometría: " + (error.message || "inténtalo de nuevo."),
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <View style={{ flex: 1 }}>
        <StatusBar barStyle="dark" />
        <LinearGradient
          colors={["#5db3d2", "#126E8F"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ flex: 1 }}
        >
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            style={{ flex: 1 }}
          >
            <ScrollView
              contentContainerStyle={{
                flexGrow: 1,
                justifyContent: "center",
                paddingHorizontal: 24,
              }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={{ alignItems: "center", marginBottom: 32 }}>
                <Animated.View
                  entering={ZoomIn.springify().damping(14).delay(80)}
                  style={{
                    backgroundColor: "#FFFFFF",
                    borderRadius: 28,
                    borderCurve: "continuous",
                    padding: 16,
                    marginBottom: 16,
                    boxShadow: "0 12px 28px rgba(0,0,0,0.22)",
                  }}
                >
                  <Image
                    source={require("../../assets/asisDNI-logo.png")}
                    style={{ width: 96, height: 96 }}
                    contentFit="contain"
                  />
                </Animated.View>

                <Animated.Text
                  entering={FadeInDown.delay(180).duration(400)}
                  style={{
                    color: "#FFFFFF",
                    fontSize: 30,
                    fontWeight: "800",
                    letterSpacing: -0.5,
                  }}
                >
                  AsistDNI
                </Animated.Text>
                <Animated.Text
                  entering={FadeInDown.delay(260).duration(400)}
                  maxFontSizeMultiplier={1.3}
                  style={{
                    color: "rgba(255,255,255,0.9)",
                    fontSize: 15,
                    marginTop: 4,
                    fontWeight: "500",
                    textAlign: "center",
                  }}
                >
                  Gestión de asistencias del Departamento DNI
                </Animated.Text>
              </View>

              <Animated.View
                entering={FadeInUp.springify().damping(18).delay(320)}
                style={{
                  backgroundColor: "#FFFFFF",
                  borderRadius: 24,
                  borderCurve: "continuous",
                  padding: 24,
                  boxShadow: "0 16px 40px rgba(0,0,0,0.25)",
                }}
              >
                <Text
                  maxFontSizeMultiplier={1.3}
                  style={{
                    fontSize: 21,
                    fontWeight: "700",
                    color: "#0F172A",
                    marginBottom: 2,
                  }}
                >
                  Bienvenido de nuevo
                </Text>
                <Text
                  maxFontSizeMultiplier={1.3}
                  style={{ fontSize: 14, color: "#64748B", marginBottom: 20 }}
                >
                  Inicia sesión para continuar
                </Text>

                <InputLogin
                  label="Correo"
                  leftIcon="envelope"
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  autoComplete="email"
                  keyboardType="email-address"
                  placeholder="correo@iglesia.com"
                />

                <InputLogin
                  label="Contraseña"
                  leftIcon="lock.fill"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoComplete="password"
                  placeholder="••••••••"
                  rightIcon={showPassword ? "eye.slash" : "eye"}
                  onRightIconPress={() => setShowPassword((v) => !v)}
                />

                <View style={{ marginTop: 8 }}>
                  <Button
                    label="INGRESAR"
                    onPress={handleLogin}
                    loading={loading}
                    fullWidth
                    size="lg"
                  />
                </View>

                {hasBiometrics && (
                  <View style={{ marginTop: 12 }}>
                    <Button
                      label={`INGRESAR CON ${biometricLabel.toUpperCase()}`}
                      onPress={handleBiometricLogin}
                      leftIcon="faceid"
                      variant="secondary"
                      fullWidth
                      size="md"
                    />
                  </View>
                )}
              </Animated.View>

              <Text
                maxFontSizeMultiplier={1.3}
                style={{
                  textAlign: "center",
                  color: "rgba(255,255,255,0.7)",
                  fontSize: 12,
                  marginTop: 24,
                }}
              >
                Versión 1.0.0 • AsistDNI Cloud
              </Text>
            </ScrollView>
          </KeyboardAvoidingView>
        </LinearGradient>
      </View>
    </TouchableWithoutFeedback>
  );
}
