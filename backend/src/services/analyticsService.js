
const DAYS_TO_ANALYZE = 30;
const TIME_ZONE = "Asia/Kolkata";

function getLocalDate(timestamp) {
  return new Date(timestamp).toLocaleDateString("en-CA", {
    timeZone: TIME_ZONE,
  });
}

function calculateDailyActivity(events) {
  const dailyMap = {};

  for (const event of events) {
    const date = getLocalDate(event.created_at);
    dailyMap[date] = (dailyMap[date] || 0) + 1;
  }

  return Object.entries(dailyMap).map(([date, count]) => ({
    date,
    count,
  }));
}

function calculateActivityByType(events) {
  const typeMap = {};

  for (const event of events) {
    const type = event.event_type || "other";
    typeMap[type] = (typeMap[type] || 0) + 1;
  }

  return Object.entries(typeMap)
    .map(([eventType, count]) => ({ eventType, count }))
    .sort((a, b) => b.count - a.count);
}

function calculateActivityByCategory(events) {
  const categoryMap = {};

  for (const event of events) {
    const category = event.entity_type || "other";
    categoryMap[category] = (categoryMap[category] || 0) + 1;
  }

  return Object.entries(categoryMap)
    .map(([entityType, count]) => ({ entityType, count }))
    .sort((a, b) => b.count - a.count);
}

function calculateWeeklyComparison(events) {
  const now = Date.now();
  const sevenDays = 7 * 24 * 60 * 60 * 1000;

  const currentWeekStart = now - sevenDays;
  const previousWeekStart = now - 2 * sevenDays;

  let currentWeek = 0;
  let previousWeek = 0;

  for (const event of events) {
    const eventTime = new Date(event.created_at).getTime();

    if (eventTime >= currentWeekStart && eventTime <= now) {
      currentWeek += 1;
    } else if (
      eventTime >= previousWeekStart &&
      eventTime < currentWeekStart
    ) {
      previousWeek += 1;
    }
  }

  const percentageChange =
    previousWeek === 0
      ? currentWeek > 0
        ? 100
        : 0
      : ((currentWeek - previousWeek) / previousWeek) * 100;

  return {
    currentWeek,
    previousWeek,
    percentageChange: Number(percentageChange.toFixed(1)),
  };
}

export async function getHistoricalAnalytics({
  supabase,
  userId,
  events: providedEvents,
}) {
  if (!userId || typeof userId !== "string") {
    throw new Error("A valid authenticated user ID is required.");
  }

  const startDate = new Date();
  startDate.setDate(startDate.getDate() - DAYS_TO_ANALYZE);

  let events;

  if (Array.isArray(providedEvents)) {
    events = providedEvents;
  } else {
    if (!supabase) {
      throw new Error("Authenticated Supabase client is required.");
    }

    const { data, error } = await supabase
      .from("activity_events")
      .select(
        "id, event_type, entity_type, entity_id, metadata, created_at"
      )
      .eq("user_id", userId)
      .gte("created_at", startDate.toISOString())
      .order("created_at", { ascending: true });

    if (error) {
      throw new Error(
        `Historical analytics query failed: ${error.message}`
      );
    }

    events = data || [];
  }

  const cutoff = startDate.getTime();

  const safeEvents = events
    .filter((event) => {
      const eventTime = new Date(event.created_at).getTime();
      return Number.isFinite(eventTime) && eventTime >= cutoff;
    })
    .sort(
      (a, b) =>
        new Date(a.created_at).getTime() -
        new Date(b.created_at).getTime()
    );

  return {
    success: true,
    totalActivities: safeEvents.length,
    dailyActivity: calculateDailyActivity(safeEvents),
    activityByType: calculateActivityByType(safeEvents),
    activityByCategory: calculateActivityByCategory(safeEvents),
    weeklyComparison: calculateWeeklyComparison(safeEvents),
    events: safeEvents,
  };
}

