import { supabase } from "../auth/supabase";

/*
=========================================
NEXDEV — HISTORICAL ANALYTICS SERVICE
=========================================

Purpose:
- Read activity_events
- Calculate historical developer activity
- Keep analytics logic outside Analytics.jsx
*/

const DAYS_TO_ANALYZE = 30;

/*
-----------------------------------------
Get authenticated user's ID
-----------------------------------------
*/
async function getCurrentUserId() {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error) {
    throw error;
  }

  if (!user) {
    throw new Error("User is not authenticated.");
  }

  return user.id;
}

/*
-----------------------------------------
Fetch activity events
-----------------------------------------
*/
async function fetchActivityEvents(userId) {
  const startDate = new Date();

  startDate.setDate(
    startDate.getDate() - DAYS_TO_ANALYZE
  );

  const { data, error } = await supabase
    .from("activity_events")
    .select(
      "id, event_type, entity_type, entity_id, metadata, created_at"
    )
    .eq("user_id", userId)
    .gte("created_at", startDate.toISOString())
    .order("created_at", {
      ascending: true,
    });

  if (error) {
    throw error;
  }

  return data || [];
}

/*
-----------------------------------------
Convert UTC timestamp to India date
-----------------------------------------
*/
function getLocalDate(timestamp) {
  return new Date(timestamp).toLocaleDateString(
    "en-CA",
    {
      timeZone: "Asia/Kolkata",
    }
  );
}

/*
-----------------------------------------
Calculate daily activity
-----------------------------------------
*/
function calculateDailyActivity(events) {
  const dailyMap = {};

  events.forEach((event) => {
    const date = getLocalDate(
      event.created_at
    );

    if (!dailyMap[date]) {
      dailyMap[date] = 0;
    }

    dailyMap[date] += 1;
  });

  return Object.entries(dailyMap).map(
    ([date, count]) => ({
      date,
      count,
    })
  );
}

/*
-----------------------------------------
Calculate activity by event type
-----------------------------------------
*/
function calculateActivityByType(events) {
  const typeMap = {};

  events.forEach((event) => {
    const type = event.event_type;

    if (!typeMap[type]) {
      typeMap[type] = 0;
    }

    typeMap[type] += 1;
  });

  return Object.entries(typeMap)
    .map(([eventType, count]) => ({
      eventType,
      count,
    }))
    .sort((a, b) => b.count - a.count);
}

/*
-----------------------------------------
Calculate activity by entity/category
-----------------------------------------
*/
function calculateActivityByCategory(events) {
  const categoryMap = {};

  events.forEach((event) => {
    const category =
      event.entity_type || "other";

    if (!categoryMap[category]) {
      categoryMap[category] = 0;
    }

    categoryMap[category] += 1;
  });

  return Object.entries(categoryMap)
    .map(([entityType, count]) => ({
      entityType,
      count,
    }))
    .sort((a, b) => b.count - a.count);
}

/*
-----------------------------------------
Calculate current & previous week
-----------------------------------------
*/
function calculateWeeklyComparison(events) {
  const now = new Date();

  const currentWeekStart =
    new Date(now);

  currentWeekStart.setDate(
    now.getDate() - 7
  );

  const previousWeekStart =
    new Date(now);

  previousWeekStart.setDate(
    now.getDate() - 14
  );

  let currentWeek = 0;
  let previousWeek = 0;

  events.forEach((event) => {
    const eventDate = new Date(
      event.created_at
    );

    if (eventDate >= currentWeekStart) {
      currentWeek += 1;
    } else if (
      eventDate >= previousWeekStart
    ) {
      previousWeek += 1;
    }
  });

  let percentageChange = 0;

  if (previousWeek === 0) {
    percentageChange =
      currentWeek > 0 ? 100 : 0;
  } else {
    percentageChange =
      ((currentWeek - previousWeek) /
        previousWeek) *
      100;
  }

  return {
    currentWeek,
    previousWeek,
    percentageChange: Number(
      percentageChange.toFixed(1)
    ),
  };
}

/*
-----------------------------------------
MAIN HISTORICAL ANALYTICS FUNCTION
-----------------------------------------
*/
export async function getHistoricalAnalytics() {
  try {
    const userId =
      await getCurrentUserId();

    const events =
      await fetchActivityEvents(userId);

    const dailyActivity =
      calculateDailyActivity(events);

    const activityByType =
      calculateActivityByType(events);

    const activityByCategory =
      calculateActivityByCategory(events);

    const weeklyComparison =
      calculateWeeklyComparison(events);

    return {
      success: true,

      totalActivities: events.length,

      dailyActivity,

      activityByType,

      activityByCategory,

      weeklyComparison,

      events,
    };
  } catch (error) {
    console.error(
      "Historical analytics error:",
      error
    );

    return {
      success: false,

      totalActivities: 0,

      dailyActivity: [],

      activityByType: [],

      activityByCategory: [],

      weeklyComparison: {
        currentWeek: 0,
        previousWeek: 0,
        percentageChange: 0,
      },

      events: [],

      error,
    };
  }
}