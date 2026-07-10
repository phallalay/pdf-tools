(function () {
  const MAX_FILES = 10;
  const MAX_FILE_SIZE = 16 * 1024 * 1024;
  const PDF_MIME = "application/pdf";
  const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
  const DEFAULT_TOOL = "merge";
  const A4_SIZE = [595.28, 841.89];
  const TEXT_SIZE = 10;

  const TOOLS = {
    merge: {
      title: "Merge PDF",
      summary: "Combine selected PDFs in the order shown.",
      accept: "application/pdf,.pdf",
      multiple: true,
      minFiles: 2,
      dropTitle: "Choose PDF files",
      action: "Merge PDFs",
      download: "Download merged PDF",
    },
    split: {
      title: "Split PDF",
      summary: "Extract selected pages into separate PDF files.",
      accept: "application/pdf,.pdf",
      multiple: false,
      minFiles: 1,
      dropTitle: "Choose one PDF",
      action: "Split PDF",
      download: "Download split ZIP",
    },
    compress: {
      title: "Compress PDF",
      summary: "Re-save and clean up a PDF. Some files may not get smaller.",
      accept: "application/pdf,.pdf",
      multiple: false,
      minFiles: 1,
      dropTitle: "Choose one PDF",
      action: "Compress PDF",
      download: "Download compressed PDF",
    },
    "pdf-to-image": {
      title: "PDF to image",
      summary: "Render each PDF page into an image file.",
      accept: "application/pdf,.pdf",
      multiple: false,
      minFiles: 1,
      dropTitle: "Choose one PDF",
      action: "Convert to images",
      download: "Download images ZIP",
    },
    "image-to-pdf": {
      title: "Image to PDF",
      summary: "Create one PDF from selected images in the order shown.",
      accept: "image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp",
      multiple: true,
      minFiles: 1,
      dropTitle: "Choose image files",
      action: "Create PDF",
      download: "Download PDF",
    },
  };

  const TOOL_ICONS = {
    merge: '<path d="M8 7h8M8 12h8M8 17h5M5 3h10l4 4v14H5V3Z"></path><path d="M15 3v5h4M4 8H2m2 8H2m20-8h-2m2 8h-2"></path>',
    split: '<path d="M7 3h8l4 4v14H7V3Z"></path><path d="M15 3v5h4M3 12h8m-4-4v8"></path>',
    compress: '<path d="M7 3h8l4 4v14H7V3Z"></path><path d="M15 3v5h4M10 10h6M11 14h4M12 18h2"></path>',
    "pdf-to-image": '<path d="M7 3h8l4 4v14H7V3Z"></path><path d="M15 3v5h4M10 16l2-2 2 2 2-3 2 3M10 11h.01"></path>',
    "image-to-pdf": '<path d="M4 5h10v8H4V5Z"></path><path d="M7 13l2-2 2 2 2-3 1 2M16 7h3l2 2v10H9v-4M19 7v3h3"></path>',
  };

  const TOOL_COMPLETED_EVENTS = {
    merge: "pdf_merge_completed",
    split: "pdf_split_completed",
    compress: "pdf_compress_completed",
    "pdf-to-image": "pdf_to_image_completed",
    "image-to-pdf": "image_to_pdf_completed",
  };

  const input = document.querySelector("#file-input");
  const dropArea = document.querySelector("#drop-area");
  const dropTitle = document.querySelector("#drop-title");
  const fileList = document.querySelector("#file-list");
  const statusText = document.querySelector("#status-text");
  const clearButton = document.querySelector("#clear-button");
  const processButton = document.querySelector("#process-button");
  const processIcon = document.querySelector("#process-icon");
  const processLabel = document.querySelector("#process-label");
  const downloadLink = document.querySelector("#download-link");
  const downloadLabel = document.querySelector("#download-label");
  const toolTitle = document.querySelector("#tool-title");
  const toolSummary = document.querySelector("#tool-summary");
  const splitOptions = document.querySelector("#split-options");
  const imageOptions = document.querySelector("#image-options");
  const imagePdfOptions = document.querySelector("#image-pdf-options");
  const pageRangesInput = document.querySelector("#page-ranges");
  const imageFormatInput = document.querySelector("#image-format");
  const pdfMarginInput = document.querySelector("#pdf-margin");
  const pdfOrientationInput = document.querySelector("#pdf-orientation");
  const pdfHeaderTextInput = document.querySelector("#pdf-header-text");
  const pdfHeaderPositionInput = document.querySelector("#pdf-header-position");
  const pdfFooterTextInput = document.querySelector("#pdf-footer-text");
  const pdfFooterPositionInput = document.querySelector("#pdf-footer-position");

  let activeTool = DEFAULT_TOOL;
  let selectedFiles = [];
  let outputUrl = "";
  let draggedIndex = null;
  let isDraggingFiles = false;

  if (window.pdfjsLib) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc =
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  }

  document.querySelectorAll(".tool-tab").forEach((button) => {
    button.addEventListener("click", () => selectTool(button.dataset.tool));
  });

  document.querySelectorAll(".icon-choice").forEach((button) => {
    button.addEventListener("click", () => selectIconChoice(button));
  });

  document.querySelectorAll("[data-track-option]").forEach((field) => {
    field.addEventListener("change", () => {
      revokeOutputUrl();
      trackToolAction("option_changed", {
        option_name: field.id,
        ...getOptionAnalytics(field),
      });
    });
  });

  window.addEventListener("hashchange", () => {
    selectTool(getToolFromUrl(), { syncUrl: false, track: false });
  });

  window.addEventListener("popstate", () => {
    selectTool(getToolFromUrl(), { syncUrl: false, track: false });
  });

  input.addEventListener("click", () => {
    trackToolAction("file_picker_opened");
  });

  input.addEventListener("change", () => {
    addFiles(Array.from(input.files || []), "picker");
    input.value = "";
  });

  ["dragenter", "dragover"].forEach((eventName) => {
    dropArea.addEventListener(eventName, (event) => {
      event.preventDefault();
      dropArea.classList.add("is-dragging");
    });
  });

  dropArea.addEventListener("dragenter", () => {
    if (!isDraggingFiles) {
      isDraggingFiles = true;
      trackToolAction("files_dragged_over");
    }
  });

  ["dragleave", "drop"].forEach((eventName) => {
    dropArea.addEventListener(eventName, (event) => {
      event.preventDefault();
      dropArea.classList.remove("is-dragging");
      isDraggingFiles = false;
    });
  });

  dropArea.addEventListener("drop", (event) => {
    addFiles(Array.from(event.dataTransfer.files || []), "drop");
  });

  clearButton.addEventListener("click", clearFiles);
  processButton.addEventListener("click", processFiles);
  downloadLink.addEventListener("click", (event) => {
    if (downloadLink.getAttribute("aria-disabled") === "true") {
      event.preventDefault();
      trackToolAction("download_blocked");
      return;
    }

    trackToolAction("download_clicked");
  });

  function selectTool(toolName, options = {}) {
    const { syncUrl = true, track = true } = options;

    if (!TOOLS[toolName]) {
      toolName = DEFAULT_TOOL;
    }

    const toolChanged = activeTool !== toolName;
    activeTool = toolName;
    const tool = TOOLS[activeTool];

    document.querySelectorAll(".tool-tab").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.tool === activeTool);
    });

    toolTitle.textContent = tool.title;
    toolSummary.textContent = tool.summary;
    input.accept = tool.accept;
    input.multiple = tool.multiple;
    dropTitle.textContent = tool.dropTitle;
    processIcon.innerHTML = TOOL_ICONS[activeTool];
    processLabel.textContent = tool.action;
    downloadLabel.textContent = tool.download;
    splitOptions.hidden = activeTool !== "split";
    imageOptions.hidden = activeTool !== "pdf-to-image";
    imagePdfOptions.hidden = activeTool !== "image-to-pdf";

    if (syncUrl) {
      updateToolUrl(activeTool);
    }

    if (toolChanged) {
      clearFiles();
    } else {
      render();
    }

    if (track) {
      trackEvent("pdf_tool_selected", { tool_name: activeTool });
      trackToolAction("tool_selected");
    }
  }

  function getToolFromUrl() {
    const hashTool = decodeURIComponent(window.location.hash.replace(/^#/, ""));
    return TOOLS[hashTool] ? hashTool : DEFAULT_TOOL;
  }

  function updateToolUrl(toolName) {
    const nextHash = `#${encodeURIComponent(toolName)}`;

    if (window.location.hash !== nextHash) {
      window.history.pushState(null, "", nextHash);
    }
  }

  function selectIconChoice(button) {
    const input = document.querySelector(`#${button.dataset.target}`);

    if (!input) {
      return;
    }

    input.value = button.dataset.value;

    document.querySelectorAll(`.icon-choice[data-target="${button.dataset.target}"]`).forEach((choice) => {
      const isSelected = choice === button;
      choice.classList.toggle("is-selected", isSelected);
      choice.setAttribute("aria-pressed", String(isSelected));
    });

    revokeOutputUrl();
    trackToolAction("option_changed", {
      option_name: button.dataset.target,
      option_value: button.dataset.value,
    });
  }

  function addFiles(files, source = "unknown") {
    const tool = TOOLS[activeTool];
    const validFiles = [];
    const rejected = [];

    revokeOutputUrl();

    files.forEach((file) => {
      if (!isAllowedFile(file)) {
        rejected.push(`${file.name} is not supported for ${tool.title}.`);
        return;
      }

      if (file.size > MAX_FILE_SIZE) {
        rejected.push(`${file.name} is larger than 16MB.`);
        return;
      }

      validFiles.push(file);
    });

    let acceptedFiles = [];

    if (!tool.multiple) {
      acceptedFiles = validFiles.slice(0, 1);
      selectedFiles = acceptedFiles;
    } else {
      const slotsLeft = MAX_FILES - selectedFiles.length;

      if (validFiles.length > slotsLeft) {
        rejected.push(`Only ${MAX_FILES} files can be used at once.`);
      }

      acceptedFiles = validFiles.slice(0, Math.max(slotsLeft, 0));
      selectedFiles = selectedFiles.concat(acceptedFiles);
    }

    render();

    if (acceptedFiles.length > 0 && selectedFiles.length > 0) {
      trackEvent("pdf_tool_files_added", {
        tool_name: activeTool,
        source,
        added_file_count: acceptedFiles.length,
        selected_file_count: selectedFiles.length,
      });
      trackToolAction("files_added", {
        source,
        added_file_count: acceptedFiles.length,
        selected_file_count: selectedFiles.length,
      });

      if (activeTool === "merge") {
        trackEvent("pdf_files_added", {
          source,
          added_file_count: acceptedFiles.length,
          selected_file_count: selectedFiles.length,
        });
      }
    }

    if (rejected.length > 0) {
      trackToolAction("files_rejected", {
        source,
        rejected_file_count: rejected.length,
        reason: "validation_failed",
      });
      setStatus(rejected[0], "error");
      return;
    }

    setStatus(getReadyMessage());
  }

  function isAllowedFile(file) {
    if (activeTool === "image-to-pdf") {
      return IMAGE_TYPES.includes(file.type) || /\.(png|jpe?g|webp)$/i.test(file.name);
    }

    return file.type === PDF_MIME || file.name.toLowerCase().endsWith(".pdf");
  }

  async function processFiles() {
    const tool = TOOLS[activeTool];

    if (selectedFiles.length < tool.minFiles) {
      trackToolAction("process_blocked", {
        reason: "not_enough_files",
        selected_file_count: selectedFiles.length,
        minimum_file_count: tool.minFiles,
      });
      setStatus(getReadyMessage(), "warning");
      return;
    }

    if (!checkLibraries()) {
      trackToolAction("process_blocked", { reason: "library_unavailable" });
      return;
    }

    trackToolAction("process_started", {
      selected_file_count: selectedFiles.length,
    });
    processButton.disabled = true;
    clearButton.disabled = true;
    processButton.classList.add("is-processing");
    processButton.setAttribute("aria-busy", "true");
    revokeOutputUrl();
    setStatus(`${tool.action}...`, "working");

    try {
      if (activeTool === "merge") {
        await mergePdfs();
      } else if (activeTool === "split") {
        await splitPdf();
      } else if (activeTool === "compress") {
        await compressPdf();
      } else if (activeTool === "pdf-to-image") {
        await pdfToImages();
      } else if (activeTool === "image-to-pdf") {
        await imagesToPdf();
      }
    } catch (error) {
      console.error(error);
      trackToolAction("process_failed", {
        error_message: error.message || "Unknown error",
      });
      setStatus("Could not process this file. It may be encrypted, damaged, or unsupported.", "error");
    } finally {
      clearButton.disabled = false;
      processButton.classList.remove("is-processing");
      processButton.removeAttribute("aria-busy");
      render();
    }
  }

  function checkLibraries() {
    if (!window.PDFLib || !window.PDFLib.PDFDocument) {
      setStatus("PDF library failed to load. Check your internet connection and reload.", "error");
      return false;
    }

    if ((activeTool === "split" || activeTool === "pdf-to-image") && !window.JSZip) {
      setStatus("ZIP library failed to load. Check your internet connection and reload.", "error");
      return false;
    }

    if (activeTool === "pdf-to-image" && !window.pdfjsLib) {
      setStatus("PDF rendering library failed to load. Check your internet connection and reload.", "error");
      return false;
    }

    return true;
  }

  async function mergePdfs() {
    const { PDFDocument } = window.PDFLib;
    const outputPdf = await PDFDocument.create();

    for (const file of selectedFiles) {
      const inputPdf = await loadPdfFile(file);
      const copiedPages = await outputPdf.copyPages(inputPdf, inputPdf.getPageIndices());
      copiedPages.forEach((page) => outputPdf.addPage(page));
    }

    const bytes = await outputPdf.save();
    setDownload(bytes, `${getFileBaseName(selectedFiles[0].name)}.pdf`, PDF_MIME);
    setStatus(`Success. Merged ${selectedFiles.length} files. Your download is ready.`, "success");
    trackComplete({ file_count: selectedFiles.length, output_size_bytes: bytes.length });
  }

  async function splitPdf() {
    const { PDFDocument } = window.PDFLib;
    const file = selectedFiles[0];
    const inputPdf = await loadPdfFile(file);
    const pageCount = inputPdf.getPageCount();
    const pageIndexes = parsePageRanges(pageRangesInput.value, pageCount);
    const zip = new window.JSZip();
    const baseName = getFileBaseName(file.name);

    for (const pageIndex of pageIndexes) {
      const outputPdf = await PDFDocument.create();
      const [page] = await outputPdf.copyPages(inputPdf, [pageIndex]);
      outputPdf.addPage(page);
      const bytes = await outputPdf.save();
      zip.file(`${baseName}-page-${pageIndex + 1}.pdf`, bytes);
    }

    const zipBlob = await zip.generateAsync({ type: "blob" });
    setDownload(zipBlob, `${baseName}-split-pages.zip`, "application/zip");
    setStatus(`Success. Split ${pageIndexes.length} pages. Your download is ready.`, "success");
    trackComplete({ file_count: 1, page_count: pageIndexes.length, output_size_bytes: zipBlob.size });
  }

  async function compressPdf() {
    const { PDFDocument } = window.PDFLib;
    const file = selectedFiles[0];
    const inputBytes = await file.arrayBuffer();
    const inputPdf = await PDFDocument.load(inputBytes, { ignoreEncryption: true });

    inputPdf.setTitle("");
    inputPdf.setAuthor("");
    inputPdf.setSubject("");
    inputPdf.setKeywords([]);
    inputPdf.setProducer("PDF Tools");
    inputPdf.setCreator("PDF Tools");

    const bytes = await inputPdf.save({ useObjectStreams: true, addDefaultPage: false });
    const difference = file.size - bytes.length;
    const message = difference > 0
      ? `Reduced by ${formatBytes(difference)}. Download is ready.`
      : "Re-saved PDF is ready, but this file did not get smaller.";

    setDownload(bytes, "compressed.pdf", PDF_MIME);
    setStatus(message, difference > 0 ? "success" : "warning");
    trackComplete({
      file_count: 1,
      input_size_bytes: file.size,
      output_size_bytes: bytes.length,
    });
  }

  async function pdfToImages() {
    const file = selectedFiles[0];
    const bytes = await file.arrayBuffer();
    const pdf = await window.pdfjsLib.getDocument({ data: bytes }).promise;
    const zip = new window.JSZip();
    const format = imageFormatInput.value;

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 2 });
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d");

      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);

      await page.render({ canvasContext: context, viewport }).promise;

      const type = format === "jpeg" ? "image/jpeg" : "image/png";
      const blob = await canvasToBlob(canvas, type, 0.92);
      zip.file(`page-${pageNumber}.${format === "jpeg" ? "jpg" : "png"}`, blob);
    }

    const zipBlob = await zip.generateAsync({ type: "blob" });
    setDownload(zipBlob, "pdf-images.zip", "application/zip");
    setStatus(`Success. Converted ${pdf.numPages} pages. Your download is ready.`, "success");
    trackComplete({ file_count: 1, page_count: pdf.numPages, output_size_bytes: zipBlob.size });
  }

  async function imagesToPdf() {
    const { PDFDocument, StandardFonts, rgb } = window.PDFLib;
    const outputPdf = await PDFDocument.create();
    const font = await outputPdf.embedFont(StandardFonts.Helvetica);
    const settings = getImagePdfSettings();
    const pageCount = selectedFiles.length;
    const [pageWidth, pageHeight] = getOutputPageSize(settings.orientation);

    for (const [index, file] of selectedFiles.entries()) {
      const bytes = await file.arrayBuffer();
      const image = await embedImage(outputPdf, file, bytes);
      const page = outputPdf.addPage([pageWidth, pageHeight]);
      const headerHeight = settings.headerText ? TEXT_SIZE + 12 : 0;
      const footerHeight = settings.footerText ? TEXT_SIZE + 12 : 0;
      const contentX = settings.margin;
      const contentY = settings.margin + footerHeight;
      const contentWidth = pageWidth - settings.margin * 2;
      const contentHeight = pageHeight - settings.margin * 2 - headerHeight - footerHeight;
      const scale = Math.min(contentWidth / image.width, contentHeight / image.height);
      const imageWidth = image.width * scale;
      const imageHeight = image.height * scale;

      page.drawImage(image, {
        x: contentX + (contentWidth - imageWidth) / 2,
        y: contentY + (contentHeight - imageHeight) / 2,
        width: imageWidth,
        height: imageHeight,
      });

      drawPageText(page, {
        text: settings.headerText,
        position: settings.headerPosition,
        pageNumber: index + 1,
        pageCount,
        x: settings.margin,
        y: pageHeight - settings.margin - TEXT_SIZE,
        width: pageWidth - settings.margin * 2,
        font,
        color: rgb(0.24, 0.27, 0.25),
      });

      drawPageText(page, {
        text: settings.footerText,
        position: settings.footerPosition,
        pageNumber: index + 1,
        pageCount,
        x: settings.margin,
        y: settings.margin,
        width: pageWidth - settings.margin * 2,
        font,
        color: rgb(0.24, 0.27, 0.25),
      });
    }

    const bytes = await outputPdf.save();
    setDownload(bytes, "images.pdf", PDF_MIME);
    setStatus(`Success. Created a PDF from ${selectedFiles.length} images. Your download is ready.`, "success");
    trackComplete({ file_count: selectedFiles.length, output_size_bytes: bytes.length });
  }

  function getImagePdfSettings() {
    const margin = Number(pdfMarginInput.value);

    return {
      margin: Number.isFinite(margin) ? Math.min(Math.max(margin, 0), 144) : 36,
      orientation: pdfOrientationInput.value === "landscape" ? "landscape" : "portrait",
      headerText: pdfHeaderTextInput.value.trim(),
      headerPosition: getTextPosition(pdfHeaderPositionInput.value),
      footerText: pdfFooterTextInput.value.trim(),
      footerPosition: getTextPosition(pdfFooterPositionInput.value),
    };
  }

  function getOutputPageSize(orientation) {
    const [width, height] = A4_SIZE;
    return orientation === "landscape" ? [height, width] : [width, height];
  }

  function getTextPosition(value) {
    return ["left", "center", "right"].includes(value) ? value : "center";
  }

  function drawPageText(page, options) {
    if (!options.text) {
      return;
    }

    const text = formatPageText(options.text, options.pageNumber, options.pageCount);
    const textWidth = options.font.widthOfTextAtSize(text, TEXT_SIZE);
    let x = options.x;

    if (options.position === "center") {
      x = options.x + (options.width - textWidth) / 2;
    } else if (options.position === "right") {
      x = options.x + options.width - textWidth;
    }

    page.drawText(text, {
      x: Math.max(options.x, x),
      y: options.y,
      size: TEXT_SIZE,
      font: options.font,
      color: options.color,
      maxWidth: options.width,
    });
  }

  function formatPageText(text, pageNumber, pageCount) {
    return text
      .replaceAll("{numberPages}", String(pageCount))
      .replaceAll("{page}", String(pageNumber));
  }

  function getFileBaseName(filename) {
    const baseName = filename.replace(/\.[^/.]+$/, "").trim();
    return baseName.replace(/[\\/:*?"<>|]+/g, "-") || "document";
  }

  async function loadPdfFile(file) {
    const bytes = await file.arrayBuffer();
    return window.PDFLib.PDFDocument.load(bytes, { ignoreEncryption: true });
  }

  async function embedImage(pdfDoc, file, bytes) {
    if (file.type === "image/png" || file.name.toLowerCase().endsWith(".png")) {
      return pdfDoc.embedPng(bytes);
    }

    return pdfDoc.embedJpg(await convertToJpegBytes(file));
  }

  async function convertToJpegBytes(file) {
    const image = await loadImage(file);
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");

    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0);

    const blob = await canvasToBlob(canvas, "image/jpeg", 0.92);
    return blob.arrayBuffer();
  }

  function loadImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const image = new Image();

      image.onload = () => {
        URL.revokeObjectURL(url);
        resolve(image);
      };

      image.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("Image failed to load"));
      };

      image.src = url;
    });
  }

  function canvasToBlob(canvas, type, quality) {
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) {
          resolve(blob);
          return;
        }

        reject(new Error("Canvas export failed"));
      }, type, quality);
    });
  }

  function parsePageRanges(value, pageCount) {
    const normalized = value.trim();

    if (!normalized) {
      return Array.from({ length: pageCount }, (_, index) => index);
    }

    const indexes = [];
    const seen = new Set();

    normalized.split(",").forEach((part) => {
      const token = part.trim();

      if (!token) {
        return;
      }

      const rangeMatch = token.match(/^(\d+)-(\d+)$/);
      const singleMatch = token.match(/^\d+$/);

      if (rangeMatch) {
        const start = Number(rangeMatch[1]);
        const end = Number(rangeMatch[2]);

        if (start < 1 || end > pageCount || start > end) {
          throw new Error("Invalid page range");
        }

        for (let page = start; page <= end; page += 1) {
          addPageIndex(indexes, seen, page - 1);
        }

        return;
      }

      if (singleMatch) {
        const page = Number(token);

        if (page < 1 || page > pageCount) {
          throw new Error("Invalid page number");
        }

        addPageIndex(indexes, seen, page - 1);
        return;
      }

      throw new Error("Invalid page range");
    });

    if (indexes.length === 0) {
      throw new Error("No pages selected");
    }

    return indexes;
  }

  function addPageIndex(indexes, seen, index) {
    if (seen.has(index)) {
      return;
    }

    indexes.push(index);
    seen.add(index);
  }

  function setDownload(data, filename, type) {
    const blob = data instanceof Blob ? data : new Blob([data], { type });
    outputUrl = URL.createObjectURL(blob);
    downloadLink.href = outputUrl;
    downloadLink.download = filename;
    downloadLink.classList.remove("is-disabled");
    downloadLink.removeAttribute("aria-disabled");
    downloadLink.removeAttribute("tabindex");
    downloadLabel.textContent = TOOLS[activeTool].download;
  }

  function render() {
    const tool = TOOLS[activeTool];

    fileList.innerHTML = "";

    selectedFiles.forEach((file, index) => {
      const item = document.createElement("li");
      item.className = "file-item";
      item.draggable = tool.multiple;
      item.dataset.index = String(index);
      item.setAttribute("aria-label", `${file.name}. Position ${index + 1}.`);

      if (tool.multiple) {
        addReorderEvents(item, index);
      }

      const number = document.createElement("span");
      number.className = "file-number";
      number.textContent = String(index + 1);

      const handle = document.createElement("span");
      handle.className = "drag-handle";
      handle.title = tool.multiple ? "Drag to reorder" : "";
      handle.setAttribute("aria-hidden", "true");
      handle.innerHTML = '<svg viewBox="0 0 24 24"><path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01"></path></svg>';

      const details = document.createElement("div");
      details.className = "file-details";

      const name = document.createElement("div");
      name.className = "file-name";
      name.textContent = file.name;

      const meta = document.createElement("div");
      meta.className = "file-meta";
      meta.textContent = formatBytes(file.size);

      const remove = document.createElement("button");
      remove.className = "remove-button";
      remove.type = "button";
      remove.title = `Remove ${file.name}`;
      remove.setAttribute("aria-label", `Remove ${file.name}`);
      remove.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"></path></svg>';
      remove.addEventListener("click", () => removeFile(index));

      details.append(name, meta);
      item.append(handle, number, details, remove);
      fileList.appendChild(item);
    });

    processButton.disabled = selectedFiles.length < tool.minFiles;
    clearButton.hidden = selectedFiles.length === 0;

    downloadLabel.textContent = TOOLS[activeTool].download;
  }

  function addReorderEvents(item, index) {
    item.addEventListener("dragstart", (event) => {
      draggedIndex = index;
      item.classList.add("is-reordering");
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", String(index));
    });

    item.addEventListener("dragend", () => {
      draggedIndex = null;
      clearDropIndicators();
    });

    item.addEventListener("dragover", (event) => {
      event.preventDefault();

      if (draggedIndex === null || draggedIndex === index) {
        return;
      }

      event.dataTransfer.dropEffect = "move";
      showDropIndicator(item, event.clientY);
    });

    item.addEventListener("dragleave", () => {
      item.classList.remove("drop-before", "drop-after");
    });

    item.addEventListener("drop", (event) => {
      event.preventDefault();

      if (draggedIndex === null) {
        return;
      }

      const dropIndex = getDropIndex(item, index, event.clientY);
      moveFile(draggedIndex, dropIndex);
    });
  }

  function removeFile(index) {
    selectedFiles.splice(index, 1);
    revokeOutputUrl();
    render();
    trackToolAction("file_removed", {
      selected_file_count: selectedFiles.length,
    });
    setStatus(selectedFiles.length ? getReadyMessage() : "No files selected.");
  }

  function moveFile(fromIndex, toIndex) {
    if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0) {
      clearDropIndicators();
      return;
    }

    const boundedToIndex = Math.min(toIndex, selectedFiles.length - 1);
    const [file] = selectedFiles.splice(fromIndex, 1);
    selectedFiles.splice(boundedToIndex, 0, file);
    revokeOutputUrl();
    render();
    trackToolAction("files_reordered", {
      from_index: fromIndex,
      to_index: boundedToIndex,
      selected_file_count: selectedFiles.length,
    });
    setStatus("File order updated. Ready to process.");
  }

  function showDropIndicator(item, clientY) {
    clearDropIndicators();

    const rect = item.getBoundingClientRect();
    const isAfter = clientY > rect.top + rect.height / 2;
    item.classList.toggle("drop-before", !isAfter);
    item.classList.toggle("drop-after", isAfter);
  }

  function getDropIndex(item, index, clientY) {
    const rect = item.getBoundingClientRect();
    const isAfter = clientY > rect.top + rect.height / 2;
    let dropIndex = isAfter ? index + 1 : index;

    if (draggedIndex !== null && draggedIndex < dropIndex) {
      dropIndex -= 1;
    }

    return dropIndex;
  }

  function clearDropIndicators() {
    document.querySelectorAll(".file-item").forEach((item) => {
      item.classList.remove("is-reordering", "drop-before", "drop-after");
    });
  }

  function clearFiles() {
    const clearedCount = selectedFiles.length;
    selectedFiles = [];
    revokeOutputUrl();
    render();
    if (clearedCount > 0) {
      trackToolAction("files_cleared", {
        cleared_file_count: clearedCount,
      });
    }
    setStatus("No files selected.");
  }

  function revokeOutputUrl() {
    if (outputUrl) {
      URL.revokeObjectURL(outputUrl);
      outputUrl = "";
    }

    downloadLink.classList.add("is-disabled");
    downloadLink.setAttribute("aria-disabled", "true");
    downloadLink.setAttribute("tabindex", "-1");
    downloadLink.removeAttribute("href");
    downloadLink.removeAttribute("download");
  }

  function setStatus(message, type) {
    statusText.className = type ? `is-${type}` : "";
    statusText.textContent = message;
  }

  function getReadyMessage() {
    const tool = TOOLS[activeTool];

    if (selectedFiles.length === 0) {
      return "No files selected.";
    }

    if (selectedFiles.length < tool.minFiles) {
      return `${selectedFiles.length} file selected. Add another file to continue.`;
    }

    return `${selectedFiles.length} file${selectedFiles.length === 1 ? "" : "s"} selected. Ready.`;
  }

  function formatBytes(bytes) {
    if (bytes < 1024 * 1024) {
      return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    }

    return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  }

  function trackComplete(parameters) {
    trackEvent("pdf_tool_completed", {
      tool_name: activeTool,
      ...parameters,
    });
    trackEvent(TOOL_COMPLETED_EVENTS[activeTool], parameters);
    trackToolAction("process_completed", parameters);
  }

  function trackToolAction(actionName, parameters = {}) {
    trackEvent("pdf_tool_action", {
      tool_name: activeTool,
      action_name: actionName,
      ...parameters,
    });
  }

  function getOptionAnalytics(field) {
    if (field.type === "text") {
      const valueLength = field.value.trim().length;

      return {
        has_value: valueLength > 0,
        value_length: valueLength,
      };
    }

    return { option_value: field.value };
  }

  function trackEvent(name, parameters) {
    if (typeof window.gtag !== "function") {
      return;
    }

    window.gtag("event", name, parameters);
  }

  selectTool(getToolFromUrl(), { track: false });
  trackToolAction("tool_loaded");
})();
