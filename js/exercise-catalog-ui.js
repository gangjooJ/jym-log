(() => {
  "use strict";

  window.JYMLog =
    window.JYMLog || {};

  const catalog =
    window.JYMLog
      .exerciseCatalog;

  const preferences =
    window.JYMLog
      .exerciseLibraryPreferences;

  const templateIdInput =
    document.getElementById(
      "exerciseTemplateIdInput"
    );

  const sourceInput =
    document.getElementById(
      "exerciseSourceInput"
    );

  const searchInput =
    document.getElementById(
      "exerciseCatalogSearchInput"
    );

  const bodyPartFilter =
    document.getElementById(
      "exerciseCatalogBodyPartFilter"
    );

  const equipmentFilter =
    document.getElementById(
      "exerciseCatalogEquipmentFilter"
    );

  const catalogViewButtons = [
    ...document.querySelectorAll(
      "[data-catalog-view]"
    )
  ];

  const favoriteCountElement =
    document.getElementById(
      "favoriteExerciseCount"
    );

  const recentCountElement =
    document.getElementById(
      "recentExerciseCount"
    );

  const resultsElement =
    document.getElementById(
      "exerciseCatalogResults"
    );

  const resultMessage =
    document.getElementById(
      "exerciseCatalogResultMessage"
    );

  const selectedSummary =
    document.getElementById(
      "exerciseTemplateSummary"
    );

  const summaryChip =
    document.getElementById(
      "exerciseCatalogSummaryChip"
    );

  const customButton =
    document.getElementById(
      "useCustomExerciseBtn"
    );

  const nameInput =
    document.getElementById(
      "exerciseNameInput"
    );

  const equipmentInput =
    document.getElementById(
      "exerciseEquipmentInput"
    );

  const primaryBodyPartInput =
    document.getElementById(
      "exercisePrimaryBodyPartInput"
    );

  const suggestionElement =
    document.getElementById(
      "exerciseTemplateSuggestion"
    );

  const suggestionTitle =
    document.getElementById(
      "exerciseTemplateSuggestionTitle"
    );

  const suggestionDescription =
    document.getElementById(
      "exerciseTemplateSuggestionDescription"
    );

  const acceptSuggestionButton =
    document.getElementById(
      "acceptExerciseTemplateSuggestionBtn"
    );

  const dismissSuggestionButton =
    document.getElementById(
      "dismissExerciseTemplateSuggestionBtn"
    );

  let initialized = false;

  let suggestedTemplateId = "";

  let catalogView = "all";

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll(
        "'",
        "&#039;"
      );
  }

  function populateSelect(
    select,
    items,
    firstOption
  ) {
    if (!select) {
      return;
    }

    select.innerHTML = [
      firstOption
        ? `
          <option
            value="${escapeHtml(
              firstOption.value
            )}"
          >
            ${escapeHtml(
              firstOption.label
            )}
          </option>
        `
        : "",

      ...items.map(
        (item) => `
          <option
            value="${escapeHtml(
              item.id
            )}"
          >
            ${escapeHtml(
              item.label
            )}
          </option>
        `
      )
    ].join("");
  }

  function populateControls() {
    if (!catalog) {
      return;
    }

    populateSelect(
      bodyPartFilter,
      catalog.bodyParts,
      {
        value: "all",
        label: "전체 부위"
      }
    );

    populateSelect(
      equipmentFilter,
      catalog
        .equipmentOptions,
      {
        value: "all",
        label: "전체 장비"
      }
    );

    populateSelect(
      equipmentInput,
      catalog
        .equipmentOptions
    );

    populateSelect(
      primaryBodyPartInput,
      catalog.bodyParts
    );
  }

  function setSummary(
    title,
    description
  ) {
    if (!selectedSummary) {
      return;
    }

    selectedSummary.innerHTML = `
      <strong>
        ${escapeHtml(title)}
      </strong>

      <span>
        ${escapeHtml(description)}
      </span>
    `;
  }

  function hideMappingSuggestion() {
    suggestedTemplateId = "";

    suggestionElement
      ?.classList.add(
        "hidden"
      );
  }

  function showMappingSuggestion(
    exercise
  ) {
    hideMappingSuggestion();

    if (
      !catalog ||
      !exercise ||
      catalog.normalizeTemplateId(
        exercise.templateId
      )
    ) {
      return;
    }

    /*
    * 이름이나 별칭이 정확히 일치할 때만
    * 기존 운동의 연결을 제안합니다.
    */
    const template =
      catalog.findTemplateByName(
        exercise.name
      );

    if (!template) {
      return;
    }

    suggestedTemplateId =
      template.id;

    if (suggestionTitle) {
      suggestionTitle.textContent =
        `"${template.name}" 종목과 연결할 수 있습니다.`;
    }

    if (suggestionDescription) {
      suggestionDescription.textContent =
        [
          `기존 이름 "${exercise.name}"이`,
          "카탈로그의 이름 또는 별칭과 정확히 일치합니다.",
          "연결 후 운동 설정을 저장해야 실제로 반영됩니다."
        ].join(" ");
    }

    if (summaryChip) {
      summaryChip.textContent = "연결 가능";
    }

    suggestionElement
      ?.classList.remove(
        "hidden"
      );
  }

  function getSuggestedTemplate() {
    if (!suggestedTemplateId) {
      return null;
    }

    return (
      catalog
        ?.getTemplateById(
          suggestedTemplateId
        ) ||
      null
    );
  }

  function updateCatalogViewControls() {
    const favoriteCount =
      preferences
        ?.getFavorites?.()
        .length ||
      0;

    const recentCount =
      preferences
        ?.getRecent?.()
        .length ||
      0;

    if (favoriteCountElement) {
      favoriteCountElement
        .textContent =
          String(
            favoriteCount
          );
    }

    if (recentCountElement) {
      recentCountElement
        .textContent =
          String(
            recentCount
          );
    }

    catalogViewButtons
      .forEach(
        (button) => {
          const active =
            button.dataset
              .catalogView ===
            catalogView;

          button.classList.toggle(
            "is-active",
            active
          );

          button.setAttribute(
            "aria-pressed",
            String(active)
          );
        }
      );
  }

  function getVisibleTemplates() {
    const matchingTemplates =
      catalog.searchTemplates({
        query:
          searchInput?.value ||
          "",

        bodyPart:
          bodyPartFilter?.value ||
          "all",

        equipment:
          equipmentFilter?.value ||
          "all"
      });

    if (
      catalogView ===
      "all"
    ) {
      return matchingTemplates;
    }

    const orderedIds =
      catalogView ===
        "favorites"
        ? preferences
            ?.getFavorites?.() ||
          []
        : preferences
            ?.getRecent?.() ||
          [];

    const matchingById =
      new Map(
        matchingTemplates.map(
          (template) => [
            template.id,
            template
          ]
        )
      );

    return orderedIds
      .map(
        (templateId) =>
          matchingById.get(
            templateId
          )
      )
      .filter(Boolean);
  }

  function setCatalogView(
    nextView
  ) {
    catalogView = [
      "all",
      "favorites",
      "recent"
    ].includes(nextView)
      ? nextView
      : "all";

    updateCatalogViewControls();
    renderResults();
  }

  function refreshPreferences() {
    updateCatalogViewControls();
    renderResults();
  }

  function getSelectedTemplateId() {
    return catalog
      ?.normalizeTemplateId(
        templateIdInput?.value
      ) || "";
  }

  function renderResults() {
    if (
      !catalog ||
      !resultsElement
    ) {
      return;
    }

    const selectedTemplateId =
      getSelectedTemplateId();

    const results =
      getVisibleTemplates();

    const favoriteIds =
      new Set(
        preferences
          ?.getFavorites?.() ||
        []
      );

    if (results.length === 0) {
      const emptyMessage =
        catalogView ===
          "favorites"
          ? "즐겨찾기한 운동이 없습니다."
          : catalogView ===
              "recent"
            ? "최근 사용한 운동이 없습니다."
            : "조건에 맞는 운동이 없습니다.";

      resultsElement.innerHTML = `
        <div
          class="exercise-catalog-empty"
        >
          ${escapeHtml(
            emptyMessage
          )}
        </div>
      `;
    } else {
      resultsElement.innerHTML =
        results.map(
          (template) => {
            const bodyPartLabel =
              catalog
                .getBodyPartLabel(
                  template
                    .primaryBodyPart
                );

            const equipmentLabels =
              template
                .recommendedEquipment
                .slice(0, 3)
                .map(
                  (equipment) =>
                    catalog
                      .getEquipmentLabel(
                        equipment
                      )
                )
                .join(" · ");

            const selected =
              template.id ===
              selectedTemplateId;

            const favorite =
              favoriteIds.has(
                template.id
              );

            const filter = equipmentFilter?.value;
            const guide = window.JYMLog.exerciseGuides?.resolve({
              templateId: template.id,
              equipment: filter && filter !== "all" ? filter : selected ? equipmentInput?.value : null,
              name: searchInput?.value
            });
            return `
              <div
                class="exercise-catalog-result-row${guide ? " has-guide" : ""}"
              >
                <button
                  class="exercise-catalog-result ${
                    selected
                      ? "selected"
                      : ""
                  }"
                  type="button"
                  data-template-id="${escapeHtml(
                    template.id
                  )}"
                  role="option"
                  aria-selected="${String(
                    selected
                  )}"
                >
                  <span>
                    <strong>
                      ${escapeHtml(
                        template.name
                      )}
                    </strong>

                    <small>
                      ${escapeHtml(
                        bodyPartLabel
                      )}
                    </small>
                  </span>

                  <em>
                    ${escapeHtml(
                      equipmentLabels ||
                      "장비 자유 선택"
                    )}
                  </em>
                </button>

                ${guide ? `<button type="button" class="guide-button" data-guide-id="${guide.id}"
                  aria-haspopup="dialog" aria-label="${escapeHtml(guide.name + " " + guide.label + " 3D 가이드")}">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
                    <path d="m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10"/>
                  </svg>3D</button>` : ""}
                <button
                  class="exercise-catalog-favorite ${
                    favorite
                      ? "is-favorite"
                      : ""
                  }"
                  type="button"
                  data-favorite-template-id="${escapeHtml(
                    template.id
                  )}"
                  aria-pressed="${String(
                    favorite
                  )}"
                  aria-label="${escapeHtml(
                    `${template.name} ${
                      favorite
                        ? "즐겨찾기 해제"
                        : "즐겨찾기 추가"
                    }`
                  )}"
                >
                  <span aria-hidden="true">
                    ★
                  </span>
                </button>
              </div>
            `;
          }
        ).join("");
    }

    if (resultMessage) {
      const viewLabel = {
        all: "전체",
        favorites: "즐겨찾기",
        recent: "최근 사용"
      }[catalogView];

      resultMessage.textContent =
        `${viewLabel} ${results.length}개 · 실제 장비는 선택 후 자유롭게 변경할 수 있습니다.`;
    }

    updateCatalogViewControls();
  }

  function setCustomExercise(
    options = {}
  ) {
    const source =
      options.source ===
        "legacy"
        ? "legacy"
        : "custom";

    hideMappingSuggestion();

    if (templateIdInput) {
      templateIdInput.value = "";
    }

    if (sourceInput) {
      sourceInput.value =
        source;
    }

    if (nameInput) {
      nameInput.readOnly =
        false;

      if (
        options.clearName ===
        true
      ) {
        nameInput.value = "";
      }
    }

    if (primaryBodyPartInput) {
      primaryBodyPartInput
        .disabled = false;

      primaryBodyPartInput
        .value =
          catalog
            ?.normalizeBodyPart(
              options
                .primaryBodyPart
            ) ||
          "other";
    }

    setSummary(
      source === "legacy"
        ? "기존 직접 입력 운동"
        : "직접 입력 운동",
      "운동 이름, 부위, 장비와 중량 조절 간격을 직접 설정합니다."
    );

    if (summaryChip) {
      summaryChip.textContent =
        source === "legacy" ? "직접 입력(기존)" : "직접 입력";
    }

    renderResults();
  }

  function selectTemplate(
    templateId,
    options = {}
  ) {
    const template =
      catalog
        ?.getTemplateById(
          templateId
        );

    if (!template) {
      return false;
    }

    hideMappingSuggestion();

    if (templateIdInput) {
      templateIdInput.value =
        template.id;
    }

    if (sourceInput) {
      sourceInput.value =
        "builtin";
    }

    if (nameInput) {
      nameInput.value =
        template.name;

      nameInput.readOnly =
        true;
    }

    if (primaryBodyPartInput) {
      primaryBodyPartInput
        .value =
          template
            .primaryBodyPart;

      primaryBodyPartInput
        .disabled = true;
    }

    if (
      equipmentInput &&
      options
        .preserveEquipment !==
          true
    ) {
      const firstEquipment =
        template
          .recommendedEquipment[0];

      // Match the variant previewed under an equipment filter.
      const filtered = equipmentFilter?.value;
      equipmentInput.value = template.recommendedEquipment.includes(filtered)
        ? filtered : firstEquipment || "other";
    }

    const bodyPartLabel =
      catalog
        .getBodyPartLabel(
          template
            .primaryBodyPart
        );

    setSummary(
      template.name,
      `${bodyPartLabel} 운동 템플릿 · 실제 장비는 아래에서 자유롭게 선택`
    );

    if (summaryChip) {
      summaryChip.textContent = template.name;
    }

    renderResults();

    return true;
  }

  function openForExercise(
    exercise
  ) {
    if (!catalog) {
      return;
    }

    catalogView =
      "all";

    updateCatalogViewControls();

    if (searchInput) {
      searchInput.value = "";
    }

    if (bodyPartFilter) {
      bodyPartFilter.value =
        "all";
    }

    if (equipmentFilter) {
      equipmentFilter.value =
        "all";
    }

    const equipment =
      catalog
        .normalizeEquipment(
          exercise?.equipment
        );

    if (equipmentInput) {
      equipmentInput.value =
        equipment;
    }

    const templateId =
      catalog
        .normalizeTemplateId(
          exercise?.templateId
        );

    if (templateId) {
      selectTemplate(
        templateId,
        {
          preserveEquipment:
            true
        }
      );

      if (equipmentInput) {
        equipmentInput.value =
          equipment;
      }

      return;
    }

    if (nameInput) {
      nameInput.value =
        String(
          exercise?.name ||
          ""
        );
    }

    setCustomExercise({
      source:
        exercise?.source ===
          "legacy"
          ? "legacy"
          : "custom",

      primaryBodyPart:
        exercise
          ?.primaryBodyPart
    });

    showMappingSuggestion(
      exercise
    );
  }

  function openForCreate() {
    hideMappingSuggestion();

    catalogView =
      preferences
        ?.getRecent?.()
        .length > 0
        ? "recent"
        : "all";

    updateCatalogViewControls();

    if (searchInput) {
      searchInput.value = "";
    }

    if (bodyPartFilter) {
      bodyPartFilter.value =
        "all";
    }

    if (equipmentFilter) {
      equipmentFilter.value =
        "all";
    }

    if (equipmentInput) {
      equipmentInput.value =
        "other";
    }

    setCustomExercise({
      clearName: true,
      source: "custom",
      primaryBodyPart:
        "other"
    });
  }

  function getDraft() {
    const templateId =
      getSelectedTemplateId();

    const source =
      templateId
        ? "builtin"
        : sourceInput?.value ===
            "legacy"
          ? "legacy"
          : "custom";

    return {
      templateId,

      equipment:
        catalog
          ?.normalizeEquipment(
            equipmentInput?.value
          ) ||
        "other",

      primaryBodyPart:
        catalog
          ?.normalizeBodyPart(
            primaryBodyPartInput
              ?.value
          ) ||
        "other",

      source
    };
  }

  function initialize() {
    if (initialized) {
      return;
    }

    initialized = true;

    if (!catalog) {
      if (resultMessage) {
        resultMessage.textContent =
          "운동 종목 카탈로그를 불러오지 못했습니다.";
      }

      return;
    }

    populateControls();

    updateCatalogViewControls();

    searchInput
      ?.addEventListener(
        "input",
        renderResults
      );

    equipmentInput?.addEventListener("change", renderResults);

    bodyPartFilter
      ?.addEventListener(
        "change",
        renderResults
      );

    equipmentFilter
      ?.addEventListener(
        "change",
        renderResults
      );

    catalogViewButtons
      .forEach(
        (button) => {
          button.addEventListener(
            "click",
            () => {
              setCatalogView(
                button.dataset
                  .catalogView
              );
            }
          );
        }
      );

    window.addEventListener(
      "jym-log:exercise-library-preferences-changed",
      refreshPreferences
    );

    resultsElement
      ?.addEventListener(
        "click",
        (event) => {
          if (
            !(
              event.target
                instanceof Element
            )
          ) {
            return;
          }

          const favoriteButton =
            event.target.closest(
              "[data-favorite-template-id]"
            );

          if (favoriteButton) {
            preferences
              ?.toggleFavorite?.(
                favoriteButton.dataset
                  .favoriteTemplateId
              );

            return;
          }

          const button =
            event.target.closest(
              "[data-template-id]"
            );

          if (!button) {
            return;
          }

          selectTemplate(
            button.dataset
              .templateId
          );
        }
      );

    customButton
      ?.addEventListener(
        "click",
        () => {
          setCustomExercise({
            clearName: true,
            source: "custom",
            primaryBodyPart:
              "other"
          });

          nameInput?.focus();
        }
      );

    acceptSuggestionButton
      ?.addEventListener(
        "click",
        () => {
          const templateId =
            suggestedTemplateId;

          if (!templateId) {
            return;
          }

          const currentEquipment =
            catalog
              .normalizeEquipment(
                equipmentInput
                  ?.value
              );

          /*
          * 기존 장비가 지정되어 있다면 유지하고,
          * ‘기타’ 상태라면 템플릿의 첫 추천 장비를 사용합니다.
          */
          const preserveEquipment =
            currentEquipment !==
            "other";

          const selected =
            selectTemplate(
              templateId,
              {
                preserveEquipment
              }
            );

          if (
            selected &&
            searchInput
          ) {
            searchInput.value =
              catalog
                .getTemplateById(
                  templateId
                )
                ?.name ||
              "";
          }
        }
      );

    dismissSuggestionButton
      ?.addEventListener(
        "click",
        () => {
          hideMappingSuggestion();

          setSummary(
            "기존 직접 입력 운동",
            "현재 운동 이름과 설정을 그대로 유지합니다."
          );

          if (summaryChip) {
            summaryChip.textContent = "직접 입력(기존)";
          }
        }
      );

    renderResults();
  }

  window.JYMLog
    .exerciseCatalogUI =
      Object.freeze({
        initialize,
        openForExercise,
        openForCreate,
        selectTemplate,
        setCustomExercise,
        renderResults,
        getDraft,
        getSuggestedTemplate,
        setCatalogView,
        refreshPreferences
      });
})();
