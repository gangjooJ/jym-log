// Shared by the training app and the offline viewer. Only exact equipment matches
// are eligible. Legacy records without equipment use the catalog's default.
(() => {
  "use strict";
  const catalog = window.JYMLog.exerciseCatalog;
  // One catalog entry per exercise. Existing variant IDs remain valid deep links.
  const equipmentOptions = ["barbell", "dumbbell", "cable"];
  const motions = [
    ["biceps-curl", "barbell-curl", "biceps-curl", "cable-curl"],
    ["bench-press", "bench-press", "dumbbell-bench", "cable-bench"],
    ["back-squat", "back-squat"],
    ["overhead-press", "overhead-press", "dumbbell-press", "cable-press"],
    ["lat-pulldown", null, null, "lat-pulldown"],
    ["deadlift", "deadlift", "dumbbell-deadlift", "cable-deadlift"],
    ["barbell-row", "barbell-row", "dumbbell-row", "cable-row"],
    ["romanian-deadlift", "romanian-deadlift", "dumbbell-rdl", "cable-rdl"],
    ["triceps-pushdown", null, null, "triceps-pushdown"],
  ];
  const guides = motions.flatMap(([templateId, ...ids]) => {
    const template = catalog.getTemplateById(templateId);
    return ids.flatMap((id, index) => {
      if (!id) return [];
      const equipment = equipmentOptions[index];
      return [
        Object.freeze({
          id,
          templateId,
          equipment,
          name: template.name,
          label: catalog.getEquipmentLabel(equipment),
          category: catalog.getBodyPartLabel(template.primaryBodyPart),
        }),
      ];
    });
  });
  function resolve(exercise) {
    if (!exercise || exercise.source === "custom") return null;
    const template = exercise.templateId
      ? catalog.getTemplateById(exercise.templateId)
      : catalog.findTemplateByName(exercise.name);
    if (!template) return null;
    let equipment = exercise.equipment;
    if (exercise.templateId && equipment === "other") return null;
    if (!equipment || equipment === "other" || equipment === "all") {
      const name = String(exercise.name || "").replace(/\s/g, "");
      equipment = name.startsWith("덤벨")
        ? "dumbbell"
        : name.startsWith("케이블")
          ? "cable"
          : template.recommendedEquipment[0];
    }
    return guides.find((g) => g.templateId === template.id && g.equipment === equipment) || null;
  }
  window.JYMLog.exerciseGuides = Object.freeze({
    guides: Object.freeze(guides),
    equipmentOptions: Object.freeze(equipmentOptions),
    resolve,
  });
})();
