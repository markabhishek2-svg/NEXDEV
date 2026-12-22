import { supabase } from "../auth/supabase";

export async function logActivity({
  eventType,
  entityType = null,
  entityId = null,
  metadata = {},
}) {
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      console.warn("Activity not logged: user is not authenticated.");
      return { success: false };
    }

    const { error } = await supabase
      .from("activity_events")
      .insert({
        user_id: user.id,
        event_type: eventType,
        entity_type: entityType,
        entity_id: entityId,
        metadata,
      });

    if (error) {
      console.error("Failed to log activity:", error);
      return { success: false, error };
    }

    return { success: true };
  } catch (error) {
    console.error("Activity logging error:", error);
    return { success: false, error };
  }
}