import type { PlanChatbotStateType } from "../../../state";
import { AIMessage } from "@langchain/core/messages";
import { validateAddTask } from "../validation";
import { extractTimeRangeFromText } from "@/utils/time-parser";

export async function handleAddTaskClarification(
  state: PlanChatbotStateType,
  userMessage: string,
): Promise<Partial<PlanChatbotStateType>> {
  // console.log("  📝 ADD TASK CLARIFICATION");

  if (!state.awaitingClarification?.context) {
    return {
      messages: [
        new AIMessage(
          "Something went wrong with the clarification. Please start over.",
        ),
      ],
      awaitingClarification: null,
    };
  }

  const context = state.awaitingClarification.context;
  const originalActivity = context.activity as string;
  const originalDay = context.day as string;
  const originalNotes = context.notes as string;

  // console.log("  📋 Original context:", { originalActivity, originalDay, originalNotes, });
  // console.log("  💬 User clarification:", userMessage);

  // Parse time from user message (handles any format and normalizes to HH:MM-HH:MM)
  const cleanMessage = userMessage.toLowerCase().trim();
  const isCancel =
    cleanMessage === "cancel" ||
    cleanMessage === "abort" ||
    cleanMessage === "stop";
  const timeRange = isCancel ? null : extractTimeRangeFromText(userMessage);
  // console.log("  ⏰ Extracted time range:", timeRange);

  if (!timeRange) {
    return {
      messages: [
        new AIMessage(
          `I couldn't understand the time from "${userMessage}". Please provide a time range like:\n` +
            `• "8:00 AM to 9:00 AM"\n` +
            `• "from 2 to 3 PM"\n` +
            `• "7:30-8:30"\n\n` +
            `Or say "cancel" to abort.`,
        ),
      ],
      awaitingClarification: state.awaitingClarification, // Keep waiting for clarification
    };
  }

  // Create complete edit analysis
  const completeEdit = {
    day: originalDay,
    timeRange: timeRange,
    activity: originalActivity,
    notes: originalNotes,
  };

  // console.log("  ✅ Complete edit:", completeEdit);

  // Create a mock analysis result for validation
  const mockAnalysis = {
    isEditRequest: true,
    isSafe: true,
    isRelevant: true,
    editType: "add_task" as const,
    extractedEdit: completeEdit,
  };

  // Validate and process the complete task
  const validationResult = await validateAddTask(state, mockAnalysis);

  if (!validationResult.isValid) {
    // If validation fails, ask for clarification again
    return {
      messages: [
        new AIMessage(
          `I couldn't add the task: ${validationResult.response.messages?.[0]?.content || "Unknown error"}. Please try again or say "cancel".`,
        ),
      ],
      awaitingClarification: state.awaitingClarification, // Keep waiting
    };
  }

  // Success - return the validation response
  return validationResult.response;
}
