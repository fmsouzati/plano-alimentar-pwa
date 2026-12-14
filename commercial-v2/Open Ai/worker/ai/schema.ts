export const trainingPlanSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    summary: { type: "string" },
    durationWeeks: { type: "integer" },
    phases: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          name: { type: "string" },
          startWeek: { type: "integer" },
          endWeek: { type: "integer" },
          focus: { type: "string" }
        },
        required: ["name","startWeek","endWeek","focus"]
      }
    },
    weeks: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          weekNumber: { type: "integer" },
          focus: { type: "string" },
          sessions: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              properties: {
                dayOfWeek: { type: "integer" },
                modality: { type: "string" },
                sessionType: { type: "string" },
                title: { type: "string" },
                details: { type: "string" },
                exercises: {
                  type: "array",
                  items: {
                    type: "object",
                    additionalProperties: false,
                    properties: {
                      name: { type: "string" },
                      sets: { type: "string" },
                      reps: { type: "string" },
                      durationMinutes: { type: "number" },
                      restSeconds: { type: "integer" },
                      notes: { type: "string" }
                    },
                    required: ["name","sets","reps","durationMinutes","restSeconds","notes"]
                  }
                }
              },
              required: ["dayOfWeek","modality","sessionType","title","details","exercises"]
            }
          }
        },
        required: ["weekNumber","focus","sessions"]
      }
    }
  },
  required: ["summary","durationWeeks","phases","weeks"]
} as const;


export const routineInterpretationSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    summary: { type: "string" },
    sessions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          dayOfWeek: { type: "integer", minimum: 1, maximum: 7 },
          orderInDay: { type: "integer", minimum: 1 },
          modality: { type: "string" },
          sessionType: { type: "string" },
          details: {
            type: "object",
            additionalProperties: false,
            properties: {
              stations: { type: "array", items: { type: "string" } },
              notes: { type: "string" }
            },
            required: ["stations", "notes"]
          }
        },
        required: ["dayOfWeek","orderInDay","modality","sessionType","details"]
      }
    }
  },
  required: ["summary","sessions"]
} as const;
