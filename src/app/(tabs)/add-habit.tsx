import { DATABASE_ID, databases, HABITS_COLLECTION_ID } from "@/lib/appwrite";
import { useAuth } from "@/lib/auth-context";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import { ID } from "react-native-appwrite";
import {
  Button,
  SegmentedButtons,
  Text,
  TextInput,
  useTheme,
} from "react-native-paper";

const FREQUENCIES = ["daily", "weekly", "monthly"];

type Frequency = "daily" | "weekly" | "monthly";

export function StreaksScreen() {
  const [title, setTitle] = useState<string>("");
  const [description, setDescription] = useState<string>("");
  const [frequency, setFrequency] = useState<Frequency>("daily");
  const [error, setError] = useState<string>("");

  const { user } = useAuth();
  const router = useRouter();
  const theme = useTheme();

  const handleSubmit = async () => {
    if (user === null) {
      return;
    }

    const data = {
      user_id: user.$id,
      title,
      description,
      frequency,
      streak_count: 0,
      last_completed: new Date().toISOString(),
    };

    try {
      await databases.createDocument(
        DATABASE_ID,
        HABITS_COLLECTION_ID,
        ID.unique(),
        data
      );
      setTitle("");
      setDescription("");
      setError("");
      router.back();
    } catch (error) {
      console.log(error);
      if (error instanceof Error) {
        setError(error.message);
        return;
      }
      setError("An error occured during the creation of a habit");
    }
  };

  return (
    <View style={styles.container}>
      <TextInput
        label="Title"
        mode="outlined"
        style={styles.input}
        value={title}
        onChangeText={setTitle}
      />
      <TextInput
        label="Description"
        mode="outlined"
        style={styles.input}
        value={description}
        onChangeText={setDescription}
      />
      <View style={styles.segmented_buttons}>
        <SegmentedButtons
          value={frequency}
          onValueChange={(value) => setFrequency(value as Frequency)}
          buttons={FREQUENCIES.map((freq) => ({
            value: freq,
            label: freq.charAt(0).toUpperCase() + freq.slice(1),
          }))}
        />
      </View>

      <Button
        mode="contained"
        onPress={handleSubmit}
        disabled={!title || !description}
      >
        Add Habit
      </Button>

      {error ? (
        <Text
          style={{
            color: theme.colors.error,
            marginTop: 10,
            marginLeft: 5,
          }}
        >
          {error}
        </Text>
      ) : null}
    </View>
  );
}

export default StreaksScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    backgroundColor: "f5f5f5",
    marginTop: 30,
  },
  input: {
    marginBottom: 16,
  },

  segmented_buttons: {
    marginBottom: 16,
  },
});
