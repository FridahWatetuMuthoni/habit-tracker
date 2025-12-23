import {
  client,
  COMPLETIONS_COLLECTION_ID,
  DATABASE_ID,
  databases,
  HABITS_COLLECTION_ID,
  RealTimeResponse,
} from "@/lib/appwrite";
import { useAuth } from "@/lib/auth-context";
import { Habit, HabitCompletion } from "@/types/database.types";
import React, { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Query } from "react-native-appwrite";
import { FlatList } from "react-native-gesture-handler";
import { Card, Text } from "react-native-paper";

interface StreakData {
  streak: number;
  bestStreak: number;
  total: number;
}

export function StreaksScreen() {
  const [error, setError] = useState<string>("");
  const [habits, setHabits] = useState<Habit[]>([]);
  const [completed_habits, setCompletedHabits] = useState<HabitCompletion[]>(
    []
  );
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();

  useEffect(() => {
    if (user) {
      const habits_channel = `databases.${DATABASE_ID}.collections.${HABITS_COLLECTION_ID}.documents`;
      const habitsSubcription = client.subscribe(
        [habits_channel],
        (response: RealTimeResponse) => {
          if (
            response.events.includes(
              "databases.*.collections.*.documents.*.create"
            )
          ) {
            fetchHabits();
          } else if (
            response.events.includes(
              "databases.*.collections.*.documents.*.update"
            )
          ) {
            fetchHabits();
          } else if (
            response.events.includes(
              "databases.*.collections.*.documents.*.delete"
            )
          ) {
            fetchHabits();
          }
        }
      );

      const habits_completion_channel = `databases.${DATABASE_ID}.collections.${COMPLETIONS_COLLECTION_ID}.documents`;
      const habitsCompletionSubcription = client.subscribe(
        [habits_completion_channel],
        (response: RealTimeResponse) => {
          if (
            response.events.includes(
              "databases.*.collections.*.documents.*.create"
            )
          ) {
            fetchCompletions();
          }
        }
      );

      fetchHabits();
      fetchCompletions();
      return () => {
        habitsSubcription();
        habitsCompletionSubcription();
      };
    }
  }, [user]);

  const fetchHabits = async () => {
    try {
      if (user === null) {
        setLoading(false);
        return;
      }
      setLoading(true);
      const response = await databases.listDocuments(
        DATABASE_ID,
        HABITS_COLLECTION_ID,
        [Query.equal("user_id", user.$id)]
      );

      setHabits(response.documents as unknown as Habit[]);
    } catch (error) {
      console.log(error);
      if (error instanceof Error) {
        setError(error.message);
        return;
      }
      setError("An error occured during habits fecthcing");
    } finally {
      setLoading(false);
    }
  };

  const fetchCompletions = async () => {
    try {
      if (user === null) {
        setLoading(false);
        return;
      }
      setLoading(true);

      const response = await databases.listDocuments(
        DATABASE_ID,
        COMPLETIONS_COLLECTION_ID,
        [Query.equal("user_id", user.$id)]
      );
      setCompletedHabits(response.documents as unknown as HabitCompletion[]);
    } catch (error) {
      console.log(error);
      if (error instanceof Error) {
        setError(error.message);
        return;
      }
      setError("An error occured during habits fecthcing");
    } finally {
      setLoading(false);
    }
  };

  const getStreakData = (habitId: string): StreakData => {
    const habit_completions = completed_habits
      ?.filter((habit) => habit.habit_id === habitId)
      .sort(
        (a, b) =>
          new Date(a.$createdAt).getTime() - new Date(b.$createdAt).getTime()
      );

    if (habit_completions.length === 0) {
      return {
        streak: 0,
        bestStreak: 0,
        total: 0,
      };
    }

    //build streak data
    let streak = 0;
    let bestStreak = 0;
    let total = habit_completions.length;
    let lastDate: Date | null = null;

    let current_streak = 0;

    habit_completions?.forEach((habit) => {
      const date = new Date(habit.$updatedAt);
      if (lastDate) {
        const diff =
          (date.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24);
        if (diff <= 1.5) {
          current_streak += 1;
        } else {
          current_streak = 1;
        }
      } else {
        current_streak = 1;
      }
      if (current_streak > bestStreak) bestStreak = current_streak;
      streak = current_streak;
      lastDate = date;
    });

    return { streak, bestStreak, total };
  };

  const habitStreaks = habits.map((habit) => {
    const { streak, bestStreak, total } = getStreakData(habit.$id);
    return { habit, bestStreak, streak, total };
  });

  const rankedHabits = habitStreaks.sort((a, b) => a.bestStreak - b.bestStreak);

  console.log(error);
  const badgeStyles = [styles.badge_1, styles.badge_2, styles.badge_3];
  return (
    <View style={styles.container}>
      <Text style={styles.title} variant="headlineSmall">
        Habit Streaks
      </Text>

      {rankedHabits.length > 0 && (
        <View style={styles.ranking_container}>
          <Text style={styles.ranking_title}> 🏅 Top Streaks</Text>
          {rankedHabits.slice(0, 3).map((item, key) => (
            <View key={key} style={styles.ranking_row}>
              <View style={[styles.ranking_badge, badgeStyles[key]]}>
                <Text style={styles.ranking_badge_text}>{key + 1}</Text>
              </View>
              <Text style={styles.ranking_habit}>{item.habit.title}</Text>
              <Text style={styles.ranking_streak}>{item.bestStreak}</Text>
            </View>
          ))}
        </View>
      )}
      {loading ? (
        <View style={styles.empty_state}>
          <Text style={styles.empty_state_text}>Loading .... </Text>
        </View>
      ) : habits.length === 0 ? (
        <View style={styles.empty_state}>
          <Text style={styles.empty_state_text}>
            No habits yet. Add your first Habit!
          </Text>
        </View>
      ) : (
        <FlatList
          data={rankedHabits}
          renderItem={({ item, index }) => (
            <Card
              key={index}
              style={[
                styles.streaks_card,
                index === 0 && styles.best_streaks_card,
              ]}
            >
              <Card.Content>
                <Text variant="titleMedium" style={styles.streaks_habit_title}>
                  {item.habit.title}
                </Text>
                <Text style={styles.straks_habit_description}>
                  {item.habit.description}
                </Text>
                <View style={styles.streaks_stats}>
                  <View style={styles.streaks_badge}>
                    <Text style={styles.stats_badge_text}>🔥{item.streak}</Text>
                    <Text style={styles.stats_badge_label}>Current</Text>
                  </View>
                  <View style={styles.best_streaks_badge}>
                    <Text style={styles.stats_badge_text}>
                      🏆{item.bestStreak}
                    </Text>
                    <Text style={styles.stats_badge_label}>Best</Text>
                  </View>
                  <View style={styles.total_streaks_badge}>
                    <Text style={styles.stats_badge_text}>✅ {item.total}</Text>
                    <Text style={styles.stats_badge_label}>Totol</Text>
                  </View>
                </View>
              </Card.Content>
            </Card>
          )}
        />
      )}
    </View>
  );
}

export default StreaksScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
    padding: 16,
  },
  title: {
    fontWeight: "bold",
    marginBottom: 16,
  },
  streaks_card: {
    marginBottom: 18,
    borderRadius: 18,
    backgroundColor: "#fff",
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    borderWidth: 1,
    borderColor: "#f0f0f0",
  },
  best_streaks_card: {
    borderWidth: 2,
    borderColor: "#7c4dff",
  },
  streaks_habit_title: {
    fontWeight: "bold",
    fontSize: 18,
    marginBottom: 2,
  },
  straks_habit_description: {
    marginBottom: 8,
    color: "#6c6c80",
  },
  streaks_stats: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 12,
    marginTop: 8,
  },
  streaks_badge: {
    backgroundColor: "#fff3e0",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
    alignItems: "center",
    minWidth: 60,
  },
  best_streaks_badge: {
    backgroundColor: "#fffde7",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
    alignItems: "center",
    minWidth: 60,
  },
  total_streaks_badge: {
    backgroundColor: "#e8f5e9",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
    alignItems: "center",
    minWidth: 60,
  },
  stats_badge_text: {
    fontWeight: "bold",
    fontSize: 15,
    color: "#22223b",
  },
  stats_badge_label: {
    fontSize: 11,
    color: "#888",
    marginTop: 2,
    fontWeight: "500",
    marginLeft: 8,
  },
  empty_state: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  empty_state_text: {
    color: "#666666",
  },
  ranking_container: {
    marginBottom: 24,
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
  },
  ranking_title: {
    fontWeight: "bold",
    fontSize: 18,
    marginBottom: 12,
    color: "#7c4dff",
    letterSpacing: 0.5,
  },
  ranking_row: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
    paddingBottom: 8,
  },
  ranking_badge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
    backgroundColor: "#e0e0e0",
  },
  ranking_badge_text: {
    fontWeight: "bold",
    color: "#fff",
    fontSize: 15,
  },
  ranking_habit: {
    flex: 1,
    fontSize: 15,
    color: "#333",
    fontWeight: "600",
  },
  ranking_streak: {
    fontSize: 14,
    color: "#7c4dff",
    fontWeight: "bold",
  },
  badge_1: {
    backgroundColor: "#ffd700",
  },
  badge_2: {
    backgroundColor: "#c0c0c0",
  },
  badge_3: {
    backgroundColor: "#cd7f32",
  },
});
