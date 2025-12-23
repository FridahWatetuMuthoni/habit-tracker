import { useAuth } from "@/lib/auth-context";
import { useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, StyleSheet, View } from "react-native";

import { Button, Text, TextInput, useTheme } from "react-native-paper";

export default function AuthScreen() {
  const [isSignUp, setIsSignUp] = useState<boolean>(false);
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const theme = useTheme();
  const { signIn, signUp } = useAuth();
  const router = useRouter();

  const handleAuth = async () => {
    if (!email.trim() || !password.trim()) {
      setError("Email and Password can't be empty");
      return;
    }

    if (password.trim().length < 6) {
      setError("Passwords must be at least 6 charaters long");
      return;
    }
    try {
      if (isSignUp) {
        const error = await signUp(email.trim(), password.trim());
        if (error) {
          setError(error);
          return;
        }
      } else {
        const error = await signIn(email.trim(), password.trim());
        if (error) {
          setError(error);
          return;
        }
      }
      setError("");
      setEmail("");
      setPassword("");
      return router.replace("./");
    } catch (error) {
      console.log(error);
      setError(null);
    }
  };

  const handleSwitchMode = () => {
    setIsSignUp((prev) => !prev);
    setError(null);
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={styles.container}
    >
      <View style={styles.login_card}>
        <Text style={styles.login_text} variant="headlineMedium">
          {isSignUp ? "Create Account" : "Welcome Back !"}
        </Text>
        <TextInput
          label="Email"
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="example@gmail.com"
          mode="outlined"
          value={email}
          onChangeText={setEmail}
        />

        <TextInput
          label="Password"
          autoCapitalize="none"
          mode="outlined"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
        />

        {error ? (
          <Text style={{ color: theme.colors.error }}>{error}</Text>
        ) : null}

        <Button style={styles.login_btn} mode="contained" onPress={handleAuth}>
          {isSignUp ? "Sign Up" : "Sign In"}
        </Button>
        <Button mode="text" onPress={handleSwitchMode}>
          {isSignUp
            ? "Do you already have an account? Sign In"
            : "Don't have an account Signup"}
        </Button>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  login_card: {
    marginTop: 200,
    padding: 15,
    gap: 10,
    flex: 1,
  },
  login_text: {
    textAlign: "center",
    marginVertical: 15,
  },
  login_btn: {
    marginTop: 10,
  },
});
