// DOM 缓存：把固定外壳节点集中到 dom，供事件与渲染模块共用。
import { $, dom } from '../core.js';

export function cacheDom() {
  dom.appShell = document.getElementById('app');
  dom.workspace = $('workspace');
  dom.brandName = $('brand-name');
  dom.toggleLeftBtn = $('toggle-left-btn');
  dom.toggleRightBtn = $('toggle-right-btn');
  dom.modeWechatBtn = $('mode-wechat');
  dom.modeXhsBtn = $('mode-xhs');
  dom.templateSelect = $('template-select');
  dom.templateGalleryBtn = $('template-gallery-btn');
  dom.skinSelect = $('skin-select');
  dom.undoBtn = $('undo-btn');
  dom.redoBtn = $('redo-btn');
  dom.saveStateBtn = $('save-state-btn');
  dom.saveStatusText = $('save-status-text');
  dom.exportHtmlBtn = $('export-html-btn');
  dom.copyAllBtn = $('copy-all-btn');

  dom.globalErrorBanner = $('global-error-banner');
  dom.globalErrorText = $('global-error-text');
  dom.retryBootstrapBtn = $('retry-bootstrap-btn');
  dom.routeAnnouncer = $('route-announcer');

  dom.categoryTabs = $('category-tabs');
  dom.layerTabs = $('layer-tabs');
  dom.drawerScrim = $('drawer-scrim');
  dom.componentCount = $('component-count');
  dom.componentList = $('component-list');

  dom.canvasModeLabel = $('canvas-mode-label');
  dom.canvasBlockCount = $('canvas-block-count');
  dom.canvasWordCount = $('canvas-word-count');
  dom.toggleInspectorBtn = $('toggle-inspector-btn');
  dom.clearCanvasBtn = $('clear-canvas-btn');
  dom.densitySelect = $('density-select');
  dom.whitespaceSelect = $('whitespace-select');
  dom.darkPreviewBtn = $('dark-preview-btn');
  dom.afDensitySelect = $('af-density-select');
  dom.afWhitespaceSelect = $('af-whitespace-select');
  dom.afSkinSelect = $('af-skin-select');
  dom.deviceFrame = $('device-frame');
  dom.devicePreviewTitle = $('device-preview-title');
  dom.deviceModeHint = $('device-mode-hint');
  dom.canvasBlocks = $('canvas-blocks');
  dom.canvasDropzone = $('canvas-dropzone');
  dom.inspectorPane = $('inspector-pane');
  dom.inspectorCloseBtn = $('inspector-close-btn');
  dom.inspectorTitle = $('inspector-title');
  dom.inspectorBody = $('inspector-body');

  dom.assetCountLabel = $('asset-count-label');
  dom.assetUploadInput = $('asset-upload-input');
  dom.assetSearchInput = $('asset-search-input');
  dom.resetFiltersBtn = $('reset-filters-btn');
  dom.collectionList = $('collection-list');
  dom.assetFilterHint = $('asset-filter-hint');
  dom.assetFilterHintText = $('asset-filter-hint-text');
  dom.assetDropzone = $('asset-dropzone');
  dom.uploadOverlay = $('upload-overlay');
  dom.assetGrid = $('asset-grid');

  dom.assetModal = $('asset-modal');
  dom.assetModalClose = $('asset-modal-close');
  dom.assetModalTitle = $('asset-modal-title');
  dom.assetModalStage = $('asset-modal-stage');
  dom.assetModalImg = $('asset-modal-img');
  dom.toggleCheckerboardBtn = $('toggle-checkerboard-btn');
  dom.assetModalMeta = $('asset-modal-meta');
  dom.assetEditForm = $('asset-edit-form');
  dom.assetEditName = $('asset-edit-name');
  dom.assetEditCollection = $('asset-edit-collection');
  dom.assetEditTags = $('asset-edit-tags');
  dom.assetInsertFromModalBtn = $('asset-insert-from-modal-btn');
  dom.assetDeleteBtn = $('asset-delete-btn');

  dom.uploadModal = $('upload-modal');
  dom.uploadModalClose = $('upload-modal-close');
  dom.uploadModalForm = $('upload-modal-form');
  dom.uploadFileSummary = $('upload-file-summary');
  dom.uploadCancelBtn = $('upload-cancel-btn');
  dom.uploadConfirmBtn = $('upload-confirm-btn');

  dom.confirmModal = $('confirm-modal');
  dom.confirmModalClose = $('confirm-modal-close');
  dom.confirmTitle = $('confirm-modal-title');
  dom.confirmMessage = $('confirm-modal-message');
  dom.confirmCancelBtn = $('confirm-cancel-btn');
  dom.confirmOkBtn = $('confirm-ok-btn');

  dom.shortcutsPanel = $('shortcuts-panel');
  dom.shortcutsCloseBtn = $('shortcuts-close-btn');

  dom.toastRegion = $('toast-region');

  // 一级导航与视图
  dom.navTabs = document.querySelectorAll('.nav-tab[data-view]');
  dom.viewPanels = document.querySelectorAll('.app-view[data-view-panel]');
  dom.topbarNewActions = $('topbar-new-actions');
  dom.editorContextActions = $('editor-context-actions');
  dom.topbarImportBtn = $('topbar-import-btn');
  dom.topbarNewDocBtn = $('topbar-new-doc-btn');
  dom.cmdkBtn = $('cmdk-btn');
  dom.uiThemeBtn = $('ui-theme-btn');
  dom.uiThemeLabel = $('ui-theme-label');
  dom.uiThemeMenu = $('ui-theme-menu');

  // 首页
  dom.homeView = $('view-home');
  dom.homeHello = $('home-hello');
  dom.homeDate = $('home-date');
  dom.homeDateMonth = $('home-date-month');
  dom.homeDateDay = $('home-date-day');
  dom.homeDateWeek = $('home-date-week');
  dom.homeDateYear = $('home-date-year');
  dom.homeHero = document.querySelector('.home-hero');
  dom.homeContinueCard = $('home-continue-card');
  dom.homePhoto = $('home-photo');
  dom.homePhotoReal = $('home-photo-real');
  dom.homeProof = $('home-proof');
  dom.homeRecent = $('home-recent');
  dom.homeRecentGrid = $('home-recent-grid');
  dom.homeAllDocs = $('home-all-docs');
  dom.homeAllDocsCount = $('home-all-docs-count');
  dom.homeImportTile = $('home-import-tile');
  dom.homeGalleryTile = $('home-gallery-tile');
  dom.homeGalleryCount = $('home-gallery-count');
  dom.homeMyTemplatesTile = $('home-my-templates-tile');
  dom.homeMyTemplatesCount = $('home-my-templates-count');
  dom.homeBlankBtn = $('home-blank-btn');
  dom.homeToolAssets = $('home-tool-assets');
  dom.homeToolAssetsCount = $('home-tool-assets-count');
  dom.homeToolComponents = $('home-tool-components');
  dom.homeToolComponentsCount = $('home-tool-components-count');
  dom.homeToolLint = $('home-tool-lint');
  dom.homeToolPreview = $('home-tool-preview');
  dom.homeToolShortcuts = $('home-tool-shortcuts');

  // 文稿页
  dom.archiveSearchInput = $('archive-search-input');
  dom.docsSortSelect = $('docs-sort-select');
  dom.archiveImportBtn = $('archive-import-btn');
  dom.archiveNewSaveBtn = $('archive-new-save-btn');
  dom.archiveSummaryText = $('archive-summary-text');
  dom.archiveGrid = $('archive-grid');
  dom.docsTrashToggle = $('docs-trash-toggle');
  dom.docsTrashCount = $('docs-trash-count');
  dom.docsTrashPanel = $('docs-trash-panel');
  dom.docsTrashList = $('docs-trash-list');

  // 编辑器与文稿菜单
  dom.currentDocLabel = $('current-doc-label');
  dom.currentDocTitleText = $('current-doc-title-text');
  dom.docMenu = $('doc-menu');
  dom.docMenuRename = $('doc-menu-rename');
  dom.docMenuNew = $('doc-menu-new');
  dom.docMenuDuplicate = $('doc-menu-duplicate');
  dom.docMenuHistory = $('doc-menu-history');
  dom.workbenchImportBtn = $('workbench-import-btn');
  dom.importDrawer = $('import-drawer');
  dom.importDrawerClose = $('import-drawer-close');
  dom.importDrawerSub = $('import-drawer-sub');

  // 一键排版 DOM
  dom.afInput = $('af-input');
  dom.afFillSampleBtn = $('af-fill-sample-btn');
  dom.afStyleGrid = $('af-style-grid');
  dom.afModeWechat = $('af-mode-wechat');
  dom.afModeXhs = $('af-mode-xhs');
  dom.afOptTitle = $('af-opt-title');
  dom.afOptSubheadings = $('af-opt-subheadings');
  dom.afOptQuotes = $('af-opt-quotes');
  dom.afOptSignoff = $('af-opt-signoff');
  dom.afAccentColor = $('af-accent-color');
  dom.afAccentText = $('af-accent-text');
  dom.afGenerateBtn = $('af-generate-btn');
  dom.afMetaStyle = $('af-meta-style');
  dom.afMetaCounts = $('af-meta-counts');
  dom.afSendWorkbenchBtn = $('af-send-workbench-btn');
  dom.afArchiveBtn = $('af-archive-btn');
  dom.afCopyBtn = $('af-copy-btn');
  dom.afDeviceFrame = $('af-device-frame');
  dom.afPreviewTitle = $('af-preview-title');
  dom.afPreviewHint = $('af-preview-hint');
  dom.afPreviewBlocks = $('af-preview-blocks');

  // 命名 / 重命名弹窗
  dom.archiveTitleModal = $('archive-title-modal');
  dom.archiveTitleModalHeading = $('archive-title-modal-heading');
  dom.archiveTitleModalClose = $('archive-title-modal-close');
  dom.archiveTitleModalForm = $('archive-title-modal-form');
  dom.archiveTitleInput = $('archive-title-input');
  dom.archiveTitleCancelBtn = $('archive-title-cancel-btn');

  // 模板画廊
  dom.templateGallery = $('template-gallery');
  dom.templateGalleryClose = $('template-gallery-close');
  dom.tplGalleryFilters = $('tpl-gallery-filters');
  dom.tplGalleryGrid = $('tpl-gallery-grid');
  dom.tplGalleryPreview = $('tpl-gallery-preview');
  dom.tplPreviewBack = $('tpl-preview-back');
  dom.tplPreviewName = $('tpl-preview-name');
  dom.tplPreviewBlocks = $('tpl-preview-blocks');
  dom.tplGalleryApply = $('tpl-gallery-apply');

  // 手机预览
  dom.previewModal = $('preview-modal');
  dom.previewModalClose = $('preview-modal-close');
  dom.previewModalCloseBtn = $('preview-modal-close-btn');
  dom.previewModalCommand = $('preview-modal-command');
  dom.previewModalUrl = $('preview-modal-url');
  dom.previewCopyCmd = $('preview-copy-cmd');

  // ⌘K 命令面板
  dom.commandPalette = $('command-palette');
  dom.cmdkInput = $('cmdk-input');
  dom.cmdkResults = $('cmdk-results');
  dom.cmdkCount = $('cmdk-count');
  dom.cmdkClose = $('cmdk-close');
}
