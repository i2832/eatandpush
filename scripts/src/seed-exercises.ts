import { db } from "@workspace/db";
import { exercisesTable } from "@workspace/db/schema";
import { inArray } from "drizzle-orm";

const exercises = [
  // ── ГРУППА 1: ГРУДЬ ──
  { id: 101, swapGroupId: 1, name: "Жим штанги лежа широким хватом", category: "chest" as const, muscleGroups: ["грудь", "трицепс", "передние дельты"], equipment: "barbell" as const, instructions: "Лечь на скамью, взять штангу широким хватом, опустить до груди и выжать вверх." },
  { id: 102, swapGroupId: 1, name: "Жим гантелей на наклонной скамье", category: "chest" as const, muscleGroups: ["верхняя грудь", "передние дельты", "трицепс"], equipment: "dumbbell" as const },
  { id: 103, swapGroupId: 1, name: "Жим гантелей лёжа", category: "chest" as const, muscleGroups: ["грудь", "трицепс", "передние дельты"], equipment: "dumbbell" as const },
  { id: 104, swapGroupId: 1, name: "Тренажёр бабочка", category: "chest" as const, muscleGroups: ["грудь"], equipment: "machine" as const, instructions: "Сидя в тренажёре, сводить рукоятки перед грудью." },
  { id: 105, swapGroupId: 1, name: "Отжимания на брусьях", category: "chest" as const, muscleGroups: ["нижняя грудь", "трицепс"], equipment: "bodyweight" as const },
  { id: 106, swapGroupId: 1, name: "Сведение рук в кроссовере", category: "chest" as const, muscleGroups: ["грудь"], equipment: "cable" as const },

  // ── ГРУППА 2: СПИНА (ТЯГА К ПОЯСУ) ──
  { id: 201, swapGroupId: 2, name: "Тяга штанги к поясу", category: "back" as const, muscleGroups: ["широчайшие", "ромбовидные", "бицепс"], equipment: "barbell" as const, instructions: "В наклоне тянуть штангу к животу, локти вдоль тела." },
  { id: 202, swapGroupId: 2, name: "Тяга блока к поясу", category: "back" as const, muscleGroups: ["широчайшие", "ромбовидные", "бицепс"], equipment: "cable" as const },
  { id: 203, swapGroupId: 2, name: "Тяга гантели в наклоне к поясу", category: "back" as const, muscleGroups: ["широчайшие", "ромбовидные", "бицепс"], equipment: "dumbbell" as const },
  { id: 204, swapGroupId: 2, name: "Т-тяга", category: "back" as const, muscleGroups: ["широчайшие", "ромбовидные"], equipment: "barbell" as const },

  // ── ГРУППА 3: НОГИ (КВАДРИЦЕПС) ──
  { id: 301, swapGroupId: 3, name: "Выпады со штангой", category: "legs" as const, muscleGroups: ["квадрицепс", "ягодицы", "бицепс бедра"], equipment: "barbell" as const },
  { id: 302, swapGroupId: 3, name: "Приседания со штангой", category: "legs" as const, muscleGroups: ["квадрицепс", "ягодицы", "бицепс бедра"], equipment: "barbell" as const, instructions: "Штанга на трапециях, ноги на ширине плеч, приседать до параллели." },
  { id: 303, swapGroupId: 3, name: "Жим ногами в тренажёре", category: "legs" as const, muscleGroups: ["квадрицепс", "ягодицы"], equipment: "machine" as const },

  // ── ГРУППА 4: БИЦЕПС ──
  { id: 401, swapGroupId: 4, name: "Сгибания со штангой стоя", category: "arms" as const, muscleGroups: ["бицепс"], equipment: "barbell" as const, instructions: "Стоя, сгибать штангу к плечам, не раскачиваясь." },
  { id: 402, swapGroupId: 4, name: "Сгибание рук в кроссовере", category: "arms" as const, muscleGroups: ["бицепс"], equipment: "cable" as const },
  { id: 403, swapGroupId: 4, name: "Концентрированное сгибание с гантелью сидя", category: "arms" as const, muscleGroups: ["бицепс"], equipment: "dumbbell" as const },
  { id: 404, swapGroupId: 4, name: "Сгибание рук на скамье Скотта", category: "arms" as const, muscleGroups: ["бицепс"], equipment: "machine" as const },

  // ── ГРУППА 5: ПЛЕЧИ (ЖИМ) ──
  { id: 501, swapGroupId: 5, name: "Жим гантелей сидя", category: "shoulders" as const, muscleGroups: ["передние дельты", "средние дельты", "трицепс"], equipment: "dumbbell" as const },
  { id: 502, swapGroupId: 5, name: "Отведение гантелей в стороны стоя", category: "shoulders" as const, muscleGroups: ["средние дельты"], equipment: "dumbbell" as const },
  { id: 503, swapGroupId: 5, name: "Тяга штанги к подбородку", category: "shoulders" as const, muscleGroups: ["трапеции", "средние дельты"], equipment: "barbell" as const },

  // ── ГРУППА 6: ТРИЦЕПС ──
  { id: 601, swapGroupId: 6, name: "Разгибание в блоке перед собой", category: "arms" as const, muscleGroups: ["трицепс"], equipment: "cable" as const },
  { id: 602, swapGroupId: 6, name: "Французский жим", category: "arms" as const, muscleGroups: ["трицепс"], equipment: "barbell" as const, instructions: "Лёжа на скамье, опускать штангу ко лбу, разгибая локти." },
  { id: 603, swapGroupId: 6, name: "Разгибание с гантелями из-за головы", category: "arms" as const, muscleGroups: ["трицепс"], equipment: "dumbbell" as const },
  { id: 604, swapGroupId: 6, name: "Разгибание в блоке из-за головы", category: "arms" as const, muscleGroups: ["трицепс"], equipment: "cable" as const },

  // ── ГРУППА 7: СПИНА (ШИРОЧАЙШИЕ) ──
  { id: 701, swapGroupId: 7, name: "Подтягивания параллельным хватом", category: "back" as const, muscleGroups: ["широчайшие", "бицепс"], equipment: "bodyweight" as const },
  { id: 702, swapGroupId: 7, name: "Тяга вертикального блока прямым хватом", category: "back" as const, muscleGroups: ["широчайшие", "бицепс"], equipment: "cable" as const },
  { id: 703, swapGroupId: 7, name: "Пуловер в блоке", category: "back" as const, muscleGroups: ["широчайшие", "грудь"], equipment: "cable" as const },

  // ── ГРУППА 8: БИЦЕПС БЕДРА ──
  { id: 801, swapGroupId: 8, name: "Румынская тяга", category: "legs" as const, muscleGroups: ["бицепс бедра", "ягодицы", "поясница"], equipment: "barbell" as const, instructions: "Ноги почти прямые, опускать штангу вдоль ног, сгибаясь в бёдрах." },
  { id: 802, swapGroupId: 8, name: "Сгибание ног в тренажёре", category: "legs" as const, muscleGroups: ["бицепс бедра"], equipment: "machine" as const },

  // ── ГРУППА 9: ПРЕСС ──
  { id: 901, swapGroupId: 9, name: "Скручивания", category: "core" as const, muscleGroups: ["пресс"], equipment: "bodyweight" as const },
  { id: 902, swapGroupId: 9, name: "Подъёмы ног", category: "core" as const, muscleGroups: ["пресс", "сгибатели бедра"], equipment: "bodyweight" as const },
  { id: 903, swapGroupId: 9, name: "Скручивание стоя в кроссовере", category: "core" as const, muscleGroups: ["пресс", "косые"], equipment: "cable" as const },

  // ── ГРУППА 10: ЯГОДИЦЫ / ПОЯСНИЦА ──
  { id: 1001, swapGroupId: 10, name: "Экстензия", category: "back" as const, muscleGroups: ["поясница", "ягодицы", "бицепс бедра"], equipment: "machine" as const },
  { id: 1002, swapGroupId: 10, name: "Ягодичный мост", category: "legs" as const, muscleGroups: ["ягодицы", "бицепс бедра"], equipment: "barbell" as const },

  // ── ГРУППА 11: ПЛЕЧИ (ПОДЪЁМЫ) ──
  { id: 1101, swapGroupId: 11, name: "Подъём штанги перед собой", category: "shoulders" as const, muscleGroups: ["передние дельты"], equipment: "barbell" as const },
  { id: 1102, swapGroupId: 11, name: "Подъём гантелей перед собой", category: "shoulders" as const, muscleGroups: ["передние дельты"], equipment: "dumbbell" as const },
  { id: 1103, swapGroupId: 11, name: "Отведение гантелей лёжа", category: "shoulders" as const, muscleGroups: ["задние дельты"], equipment: "dumbbell" as const },

  // ── ГРУППА 12: ИКРЫ ──
  { id: 1201, swapGroupId: 12, name: "Поднятие на носки сидя", category: "legs" as const, muscleGroups: ["камбаловидная"], equipment: "machine" as const },
  { id: 1202, swapGroupId: 12, name: "Поднятие на носки стоя", category: "legs" as const, muscleGroups: ["икры"], equipment: "machine" as const },
];

async function seed() {
  console.log("Пересеиваем упражнения...");

  const ids = exercises.map(e => e.id);
  // Delete existing non-custom exercises
  const existing = await db.select({ id: exercisesTable.id }).from(exercisesTable);
  if (existing.length > 0) {
    await db.delete(exercisesTable).where(
      inArray(exercisesTable.id, existing.map(e => e.id))
    );
  }

  // Insert in batches
  await db.insert(exercisesTable).values(exercises.map(e => ({
    id: e.id,
    name: e.name,
    category: e.category,
    muscleGroups: e.muscleGroups,
    equipment: e.equipment,
    description: null,
    instructions: e.instructions ?? null,
    isCustom: false,
    swapGroupId: e.swapGroupId,
  }))).onConflictDoNothing();

  console.log(`Готово! Добавлено ${exercises.length} упражнений.`);
  process.exit(0);
}

seed().catch(err => {
  console.error(err);
  process.exit(1);
});
