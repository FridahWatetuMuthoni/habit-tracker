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
import AntDesign from "@expo/vector-icons/AntDesign";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import { useEffect, useRef, useState } from "react";
import { FlatList, StyleSheet, View } from "react-native";
import { ID, Query } from "react-native-appwrite";
import { Swipeable } from "react-native-gesture-handler";
import { Button, Surface, Text, useTheme } from "react-native-paper";

export default function Index() {
  const [error, setError] = useState<string>("");
  const [habits, setHabits] = useState<Habit[]>([]);
  const [completed_habits, setCompletedHabits] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const swipeable_refs = useRef<{ [key: string]: Swipeable | null }>({});

  const { logout, user } = useAuth();
  const theme = useTheme();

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
            fetchTodayCompletions();
          }
        }
      );

      fetchHabits();
      fetchTodayCompletions();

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

  const fetchTodayCompletions = async () => {
    try {
      if (user === null) {
        setLoading(false);
        return;
      }
      setLoading(true);

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const response = await databases.listDocuments(
        DATABASE_ID,
        COMPLETIONS_COLLECTION_ID,
        [
          Query.equal("user_id", user.$id),
          Query.greaterThanEqual("$updatedAt", today.toISOString()),
        ]
      );
      const completions = response.documents as unknown as HabitCompletion[];
      setCompletedHabits(completions.map((c) => c.habit_id));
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

  const handle_delete_habit = async (id: string) => {
    try {
      await databases.deleteDocument(DATABASE_ID, HABITS_COLLECTION_ID, id);
    } catch (error) {
      console.log(error);
      if (error instanceof Error) {
        setError(error.message);
        return;
      }
      setError("An error occured when deleting a habit");
    }
  };

  const handle_complete_habit = async (id: string) => {
    if (!user || completed_habits?.includes(id)) return;
    try {
      const data = {
        habit_id: id,
        user_id: user.$id,
      };

      //add it to the completed table
      await databases.createDocument(
        DATABASE_ID,
        COMPLETIONS_COLLECTION_ID,
        ID.unique(),
        data
      );

      //update habit
      const habit = habits?.find((h) => h.$id === id);

      if (!habit) return;

      const updated_data = {
        streak_count: habit.streak_count + 1,
        last_completed: new Date().toISOString(),
      };
      await databases.updateDocument(
        DATABASE_ID,
        HABITS_COLLECTION_ID,
        id,
        updated_data
      );
    } catch (error) {
      console.log(error);
      if (error instanceof Error) {
        setError(error.message);
        return;
      }
      setError("An error occured when updating a habit");
    }
  };

  const isHabitCompleted = (habitId: string) =>
    completed_habits?.includes(habitId);

  const renderRightActions = () => {
    return (
      <View style={styles.swipe_action_right}>
        <AntDesign name="check-circle" size={32} color="#fff" />
      </View>
    );
  };

  const renderLeftActions = () => {
    return (
      <View style={styles.swipe_action_left}>
        <FontAwesome name="trash" size={32} color="#fff" />
      </View>
    );
  };
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text variant="headlineSmall" style={styles.header_title}>
          Today`s Habits
        </Text>
        <Button mode="text" onPress={logout} icon={"logout"}>
          Sign Out
        </Button>
      </View>

      <View style={styles.empty_state}>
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

      {loading ? (
        <View style={styles.empty_state}>
          <Text style={styles.empty_state_text}>Loading .... </Text>
        </View>
      ) : habits?.length === 0 ? (
        <View style={styles.empty_state}>
          <Text style={styles.empty_state_text}>
            No habits yet. Add your first Habit!
          </Text>
        </View>
      ) : (
        <FlatList
          data={habits}
          keyExtractor={(item) => item.$id}
          renderItem={({ item, index }) => (
            <Swipeable
              ref={(ref) => {
                swipeable_refs.current[item.$id] = ref;
              }}
              key={index}
              overshootLeft={false}
              overshootRight={false}
              renderLeftActions={renderLeftActions}
              renderRightActions={renderRightActions}
              onSwipeableOpen={(direction) => {
                if (direction === "left") {
                  handle_delete_habit(item.$id);
                } else if (direction === "right") {
                  handle_complete_habit(item.$id);
                }

                swipeable_refs.current[item.$id]?.close();
              }}
            >
              <Surface
                style={[
                  styles.card,
                  isHabitCompleted(item.$id) && styles.card_completed,
                ]}
                elevation={0}
              >
                <View style={styles.habit_card}>
                  <Text style={styles.habit_card_title}>{item.title}</Text>
                  <Text style={styles.habit_card_description}>
                    {item.description}
                  </Text>
                  <View style={styles.habit_card_footer}>
                    <View style={styles.habit_streak_badge}>
                      <AntDesign name="fire" size={18} color="#ff9800" />
                      <Text style={styles.habit_streak_text}>
                        {item.streak_count} day streak
                      </Text>
                    </View>
                    <View style={styles.habit_frequency_badge}>
                      <Text style={styles.habit_frequency_text}>
                        {item.frequency.charAt(0).toUpperCase() +
                          item.frequency.slice(1)}
                      </Text>
                    </View>
                  </View>
                </View>
              </Surface>
            </Swipeable>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    backgroundColor: "#f5f5f5",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 24,
  },
  header_title: {
    fontWeight: "bold",
  },
  empty_state: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  empty_state_text: {
    color: "#666666",
  },
  card: {
    marginBottom: 18,
    borderRadius: 18,
    backgroundColor: "#f7f2fa",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
    borderColor: "#ecdaf7ff",
    borderStyle: "solid",
    borderWidth: 1,
  },
  card_completed: {
    backgroundColor: "#ecdcf7ff",
  },
  habit_card: {
    padding: 20,
  },
  habit_card_title: {
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 4,
    color: "#22223b",
  },
  habit_card_description: {
    fontSize: 15,
    marginBottom: 16,
    color: "#6c6c80",
  },
  habit_card_footer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  habit_streak_badge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff3e0",
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  habit_streak_text: {
    marginLeft: 6,
    color: "#ff9800",
    fontWeight: "bold",
    fontSize: 14,
  },
  habit_frequency_badge: {
    backgroundColor: "#ede7f6",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  habit_frequency_text: {
    color: "#7c4dff",
    fontWeight: "bold",
    fontSize: 14,
  },
  swipe_action_right: {
    backgroundColor: "#4caf50",
    justifyContent: "center",
    alignItems: "flex-end",
    flex: 1,
    borderRadius: 18,
    marginBottom: 18,
    marginTop: 2,
    paddingRight: 16,
  },
  swipe_action_left: {
    justifyContent: "center",
    alignItems: "flex-start",
    flex: 1,
    backgroundColor: "#e53936",
    borderRadius: 18,
    marginBottom: 18,
    marginTop: 2,
    paddingLeft: 16,
  },
});
