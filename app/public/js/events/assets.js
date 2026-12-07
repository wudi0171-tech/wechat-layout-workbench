// 素材库事件：筛选、上传入口、拖放与素材详情弹窗。
import { dom, state } from '../core.js';
import { insertAssetIntoCanvas } from '../canvas.js';
import { closeAssetModal, closeUploadModal, handleDeleteAssetClick, handleSaveAssetMeta, handleUploadSubmit, openUploadModal, renderCollectionList } from '../assets.js';
import { refreshAssets } from '../persistence.js';

export function bindAssetEvents() {
  // ---- 素材筛选 / 上传 / 详情 ----
  let searchTimer = null;
  dom.assetSearchInput.addEventListener('input', (e) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.assetFilters.q = e.target.value.trim();
      refreshAssets();
    }, 220);
  });

  document.querySelectorAll('[data-asset-type]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-asset-type]').forEach((b) => {
        b.classList.remove('is-active');
        b.setAttribute('aria-selected', 'false');
      });
      btn.classList.add('is-active');
      btn.setAttribute('aria-selected', 'true');
      state.assetFilters.type = btn.dataset.assetType || '';
      refreshAssets();
    });
  });

  dom.resetFiltersBtn.addEventListener('click', () => {
    state.assetFilters = { collection: '', q: '', type: '' };
    dom.assetSearchInput.value = '';
    document.querySelectorAll('[data-asset-type]').forEach((b) => {
      const isAll = (b.dataset.assetType || '') === '';
      b.classList.toggle('is-active', isAll);
      b.setAttribute('aria-selected', isAll ? 'true' : 'false');
    });
    renderCollectionList();
    refreshAssets();
  });

  const uploadTrigger = document.querySelector('.upload-trigger');
  uploadTrigger?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      dom.assetUploadInput.click();
    }
  });
  dom.assetUploadInput.addEventListener('change', (e) => {
    if (e.target.files?.length) openUploadModal(e.target.files);
  });

  let dragCounter = 0;
  dom.assetDropzone.addEventListener('dragenter', (e) => {
    if (e.dataTransfer?.types.includes('Files')) {
      e.preventDefault();
      dragCounter += 1;
      dom.uploadOverlay.hidden = false;
    }
  });
  dom.assetDropzone.addEventListener('dragover', (e) => {
    if (e.dataTransfer?.types.includes('Files')) e.preventDefault();
  });
  dom.assetDropzone.addEventListener('dragleave', () => {
    dragCounter = Math.max(0, dragCounter - 1);
    if (dragCounter === 0) dom.uploadOverlay.hidden = true;
  });
  dom.assetDropzone.addEventListener('drop', (e) => {
    dragCounter = 0;
    dom.uploadOverlay.hidden = true;
    if (e.dataTransfer?.files?.length) {
      e.preventDefault();
      openUploadModal(e.dataTransfer.files);
    }
  });

  dom.assetModalClose.addEventListener('click', closeAssetModal);
  dom.assetModal.addEventListener('click', (e) => {
    if (e.target === dom.assetModal) closeAssetModal();
  });
  dom.toggleCheckerboardBtn.addEventListener('click', () => {
    dom.assetModalStage.classList.toggle('is-checkerboard');
  });
  dom.assetEditForm.addEventListener('submit', handleSaveAssetMeta);
  dom.assetInsertFromModalBtn.addEventListener('click', () => {
    const asset = state.allAssetsById.get(state.activeAssetModalId);
    if (asset) {
      insertAssetIntoCanvas(asset);
      closeAssetModal();
    }
  });
  dom.assetDeleteBtn.addEventListener('click', handleDeleteAssetClick);

  dom.uploadModalClose.addEventListener('click', closeUploadModal);
  dom.uploadCancelBtn.addEventListener('click', closeUploadModal);
  dom.uploadModal.addEventListener('click', (e) => {
    if (e.target === dom.uploadModal) closeUploadModal();
  });
  dom.uploadModalForm.addEventListener('submit', handleUploadSubmit);
}
