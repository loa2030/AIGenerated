// ===================================
// GLOBAL
// ===================================

let historyItems = [];
let currentFilter = 'all';

let selectedSize = "512x512";

let currentWorkflow = "Pixel Art";
let currentImg2ImgModel = "aziibpixelmix_v10.safetensors";

const workflowMap = {
    "Aziibpixelmix": "Pixel Art",
    "absoluteRealisticVision": "phlong",
};

// ===================================
// HISTORY
// ===================================

function addToHistory(imageUrl, prompt, type = 'image') {

    const item = {
        id: Date.now(),
        imageUrl,
        prompt,
        type,
        timestamp: Date.now()
    };

    historyItems.unshift(item);

    updateHistoryUI();
}

function getRelativeDate(timestamp) {

    const now = Date.now();

    const diff = now - timestamp;

    const days = Math.floor(
        diff / (1000 * 60 * 60 * 24)
    );

    if (days === 0) return 'Hôm nay';

    if (days === 1) return 'Hôm qua';

    return `${days} ngày trước`;
}

function updateHistoryUI() {

    const grid =
        document.getElementById('historyGrid');

    const emptyState =
        document.getElementById('emptyHistory');

    const countEl =
        document.getElementById('historyCount');

    const searchTerm =
        document.getElementById('historySearch')
        .value
        .toLowerCase();

    let filteredItems = historyItems.filter(item => {

        const matchesFilter =
            currentFilter === 'all'
            || item.type === currentFilter;

        const matchesSearch =
            item.prompt.toLowerCase()
            .includes(searchTerm);

        return matchesFilter && matchesSearch;
    });

    countEl.textContent =
        `${historyItems.length} tác phẩm đã tạo`;

    if (filteredItems.length === 0) {

        grid.style.display = 'none';

        emptyState.style.display = 'flex';

        return;
    }

    grid.style.display = 'grid';

    emptyState.style.display = 'none';

    grid.innerHTML = filteredItems.map(item => `

        <div class="history-item"
            onclick="viewHistoryItem(${item.id})">

            <img src="${item.imageUrl}"
                alt="${item.prompt}">

            <div class="history-overlay">

                <span class="history-type">
                    ${item.type}
                </span>

                <span class="history-date">
                    ${getRelativeDate(item.timestamp)}
                </span>

            </div>

        </div>

    `).join('');
}

function viewHistoryItem(id) {

    const item =
        historyItems.find(i => i.id === id);

    if (!item) return;

    showPromptModal(item.prompt);
}

function filterHistory() {

    updateHistoryUI();
}

function setHistoryFilter(filter) {

    currentFilter = filter;

    document.querySelectorAll('.filter-btn')
        .forEach(btn => {

            btn.classList.toggle(
                'active',
                btn.dataset.filter === filter
            );
        });

    updateHistoryUI();
}

// ===================================
// TABS
// ===================================

function switchTab(tabId) {

    document.querySelectorAll('.nav-item')
        .forEach(item => {

            item.classList.remove('active');
        });

    document.querySelector(
        `[data-tab="${tabId}"]`
    ).classList.add('active');

    document.querySelectorAll('.tab-content')
        .forEach(content => {

            content.classList.remove('active');
        });

    document.getElementById(`tab-${tabId}`)
        .classList.add('active');
}

// ===================================
// ADVANCED SETTINGS
// ===================================

function toggleAdvanced() {

    const content =
        document.getElementById('advancedContent');

    const arrow =
        document.getElementById('advancedArrow');

    content.classList.toggle('show');

    arrow.style.transform =
        content.classList.contains('show')
        ? 'rotate(180deg)'
        : 'rotate(0deg)';
}

// ===================================
// SLIDERS
// ===================================

function updateSliderValue(type) {

    if (type === 'steps') {

        document.getElementById('stepsValue')
            .textContent =
            document.getElementById('stepsSlider')
            .value;
    }

    if (type === 'cfg') {

        document.getElementById('cfgValue')
            .textContent =
            document.getElementById('cfgSlider')
            .value;
    }
}

// ===================================
// SIZE SELECT
// ===================================

function selectSize(element, size) {

    document.querySelectorAll('.size-option')
        .forEach(btn => {

            btn.classList.remove('active');
        });

    element.classList.add('active');

    selectedSize = size;

    console.log("Selected size:", selectedSize);
}

// ===================================
// PROMPT SUGGESTION
// ===================================

function usePrompt(prompt) {

    document.getElementById('promptInput')
        .value = prompt;
}

// ===================================
// MODEL DROPDOWN
// ===================================

function toggleDropdown(event) {

    event.stopPropagation();

    document.getElementById('modelDropdown')
        .classList.toggle('show');
}

function selectModel(name, desc, event) {

    event.stopPropagation();

    document.getElementById('selectedModel')
        .textContent = name;

    document.getElementById('selectedModelDesc')
        .textContent = desc;

    document.getElementById('modelDropdown')
        .classList.remove('show');

    // workflow hiện tại
    currentWorkflow = workflowMap[name];
    console.log("Workflow:", currentWorkflow);

}

// ===================================
// CLOSE DROPDOWN
// ===================================

document.addEventListener('click', function(e) {

    const modelWrapper =
        document.querySelector('.model-wrapper');

    if (
        modelWrapper &&
        !modelWrapper.contains(e.target)
    ) {

        document.getElementById('modelDropdown')
            .classList.remove('show');
    }

    const img2imgWrapper =
        document.querySelector(
            '#tab-img2img .model-wrapper'
        );

    if (
        img2imgWrapper &&
        !img2imgWrapper.contains(e.target)
    ) {

        document.getElementById('img2imgDropdown')
            .classList.remove('show');
    }
});

// ===================================
// GENERATE IMAGE
// ===================================

async function generateImage() {

    const prompt =
        document.getElementById('promptInput')
        .value
        .trim();

    if (!prompt) {

        alert('Vui lòng nhập prompt!');
        return;
    }

    const negativePrompt =
        document.getElementById('negativePrompt')
        .value
        .trim();

    const steps = parseInt(
        document.getElementById('stepsSlider')
        .value
    );

    const cfg = parseFloat(
        document.getElementById('cfgSlider')
        .value
    );

    const btn =
        document.getElementById('generateBtn');

    const placeholder =
        document.getElementById('placeholder');

    const loading =
        document.getElementById('loading');

    const generatedImage =
        document.getElementById('generatedImage');

    const imageActions =
        document.getElementById('imageActions');

    // loading ui

    btn.disabled = true;

    btn.innerHTML = `
        <div class="spinner"
            style="width:20px;height:20px;border-width:2px;">
        </div>
        Đang tạo...
    `;

    placeholder.style.display = 'none';

    loading.classList.add('show');

    imageActions.classList.remove('show');

    generatedImage.style.display = 'none';

    try {

        console.log({
            prompt,
            negativePrompt,
            steps,
            cfg,
            size: selectedSize
        });

        const response = await fetch('/generate', {

            method: 'POST',

            headers: {
                'Content-Type': 'application/json'
            },

            body: JSON.stringify({

                prompt: prompt,

                negative_prompt: negativePrompt,

                steps: steps,

                cfg: cfg,

                size: selectedSize,
                
                workflow: currentWorkflow
            })
        });

        if (!response.ok) {

            throw new Error(
                `HTTP ${response.status}`
            );
        }

        const data = await response.json();

        console.log(data);

        if (data.status !== 'success') {

            throw new Error(
                data.message || 'Generate failed'
            );
        }

        loading.classList.remove('show');

        generatedImage.src =
            data.image_url + '&t=' + Date.now();

        generatedImage.style.display = 'block';

        imageActions.classList.add('show');

        addToHistory(
            generatedImage.src,
            prompt,
            'image'
        );

    } catch (error) {

        console.error(error);

        loading.classList.remove('show');

        placeholder.style.display = 'flex';

        alert(error.message);

    } finally {

        btn.disabled = false;

        btn.innerHTML = `
            <svg class="icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2">

                <polygon points="
                    12 2
                    15.09 8.26
                    22 9.27
                    17 14.14
                    18.18 21.02
                    12 17.77
                    5.82 21.02
                    7 14.14
                    2 9.27
                    8.91 8.26
                    12 2
                "/>

            </svg>

            Generate
        `;
    }
}

// ===================================
// DOWNLOAD IMAGE
// ===================================

function downloadImage() {

    const img =
        document.getElementById('generatedImage');

    const link =
        document.createElement('a');

    link.href = img.src;

    link.download = 'ai-image.png';

    link.click();
}

// ===================================
// REGENERATE
// ===================================

function regenerate() {

    generateImage();
}
// ===================================
// ===================================
// ===================================
// ===================================
// ===================================
// ===================================


// ===================================
// VIDEO SETTINGS
// ===================================

let selectedVideoSize = "512x512";

// ===================================
// ADVANCED SETTINGS
// ===================================

function toggleVideoAdvanced() {

    const content =
        document.getElementById('videoAdvancedContent');

    const arrow =
        document.getElementById('videoAdvancedArrow');

    content.classList.toggle('show');

    arrow.style.transform =
        content.classList.contains('show')
        ? 'rotate(180deg)'
        : 'rotate(0deg)';
}

// ===================================
// VIDEO SLIDERS
// ===================================

function updateVideoSliderValue(type) {

    if (type === 'steps') {

        document.getElementById('videoStepsValue')
            .textContent =
            document.getElementById('videoStepsSlider')
            .value;
    }

    if (type === 'cfg') {

        document.getElementById('videoCfgValue')
            .textContent =
            document.getElementById('videoCfgSlider')
            .value;
    }

    if (type === 'seconds') {

        document.getElementById('videoSecondsValue')
            .textContent =
            document.getElementById('videoSecondsSlider')
            .value;
    }
}

// ===================================
// VIDEO SIZE
// ===================================

function selectVideoSize(element, size) {

    document
        .querySelectorAll('#tab-create-video .size-option')
        .forEach(btn => {

            btn.classList.remove('active');
        });

    element.classList.add('active');

    selectedVideoSize = size;

    console.log("Video size:", size);
}

// ===================================
// VIDEO PROMPT
// ===================================

function useVideoPrompt(prompt) {

    document.getElementById('videoPromptInput')
        .value = prompt;
}

// ===================================
// GENERATE VIDEO
// ===================================

async function generateVideo() {

    const prompt =
        document.getElementById('videoPromptInput')
        .value
        .trim();

    if (!prompt) {

        alert('Vui lòng nhập prompt!');
        return;
    }

    const negativePrompt =
        document.getElementById('videoNegativePrompt')
        .value
        .trim();

    const steps = parseInt(
        document.getElementById('videoStepsSlider')
        .value
    );

    const cfg = parseFloat(
        document.getElementById('videoCfgSlider')
        .value
    );

    const seconds = parseInt(
        document.getElementById('videoSecondsSlider')
        .value
    );

    const btn =
        document.getElementById('generateVideoBtn');

    const placeholder =
        document.getElementById('videoPlaceholder');

    const loading =
        document.getElementById('videoLoading');

    const generatedVideo =
        document.getElementById('generatedVideo');

    const videoActions =
        document.getElementById('videoActions');

    // loading UI

    btn.disabled = true;

    btn.innerHTML = `
        <div class="spinner"
            style="width:20px;height:20px;border-width:2px;">
        </div>
        Đang tạo video...
    `;

    placeholder.style.display = 'none';

    loading.classList.add('show');

    generatedVideo.style.display = 'none';



    try {

        console.log({
            prompt,
            negativePrompt,
            steps,
            cfg,
            seconds,
            size: selectedVideoSize
        });

        const response = await fetch('/generate-video', {

            method: 'POST',

            headers: {
                'Content-Type': 'application/json'
            },

            body: JSON.stringify({

                prompt: prompt,

                negative_prompt: negativePrompt,

                steps: steps,

                cfg: cfg,

                seconds: seconds,

                size: selectedVideoSize
            })
        });

        if (!response.ok) {

            throw new Error(
                `HTTP ${response.status}`
            );
        }

        const data = await response.json();

        console.log(data);

        if (data.status !== 'success') {

            throw new Error(
                data.message || 'Generate failed'
            );
        }

        loading.classList.remove('show');

        generatedVideo.src =
            `${data.video_url}&v=${Date.now()}`;

        generatedVideo.onload = () => {
            
            generatedVideo.style.display = 'block';

            placeholder.style.display = 'none';

            videoActions.classList.add('show');
        };

        addToHistory(
            generatedVideo.src,
            prompt,
            'video'
        );

    } catch (error) {

        console.error(error);

        loading.classList.remove('show');

        placeholder.style.display = 'flex';

        alert(error.message);

    } finally {

        btn.disabled = false;

        btn.innerHTML = `
            <svg class="icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2">

                <polygon points="23 7 16 12 23 17 23 7"/>

                <rect
                    x="1"
                    y="5"
                    width="15"
                    height="14"
                    rx="2"
                    ry="2"
                />

            </svg>

            Tạo Video
        `;
    }
}

// ===================================
// DOWNLOAD VIDEO
// ===================================

function downloadVideo() {

    const video =
        document.getElementById(
            'generatedVideo'
        );

    const link =
        document.createElement('a');

    link.href = video.src;

    link.download = 'ai-animation.gif';

    link.click();
}

// ===================================
// REGENERATE VIDEO
// ===================================

function regenerateVideo() {

    generateVideo();
}
// ===================================
// ===================================
// ===================================
// ===================================
// ===================================
// ===================================
// IMG2IMG PREVIEW
// ===================================

function previewImg2Img(input) {

    if (!input.files || !input.files[0]) {
        return;
    }

    const reader = new FileReader();

    reader.onload = function(e) {

        document.getElementById('img2imgPreview')
            .innerHTML = `
                <img
                    src="${e.target.result}"
                    style="
                        max-width:100%;
                        border-radius:12px;
                    "
                >
            `;
    };

    reader.readAsDataURL(input.files[0]);
}

// ===================================
// INIT
// ===================================

document.addEventListener(
    'DOMContentLoaded',
    function() {

        updateHistoryUI();

        updateSliderValue('steps');
        updateSliderValue('cfg');

        updateVideoSliderValue('steps');
        updateVideoSliderValue('cfg');
        updateVideoSliderValue('seconds');
    }
);


// ===================================
// IMG2IMG DROPDOWN
// ===================================

function toggleImg2ImgDropdown(event) {

  event.stopPropagation();

  document.getElementById('img2imgDropdown')
      .classList.toggle('show');
}

function selectImg2ImgModel(name, desc, event) {

    event.stopPropagation();

    document.getElementById('img2imgSelectedModel')
        .textContent = name;

    document.getElementById('img2imgSelectedDesc')
        .textContent = desc;

    document.getElementById('img2imgDropdown')
        .classList.remove('show');
    
    // CHECKPOINT
    if (name === "Aziibpixelmix") {

        currentImg2ImgModel =
            "aziibpixelmix_v10.safetensors";
    }

    if (name === "absoluteRealisticVision") {

        currentImg2ImgModel =
            "absoluteRealisticVision_v20.safetensors";
    }
    console.log(
        "IMG2IMG MODEL:",
        currentImg2ImgModel
    );
    
}

// ===================================
// IMG2IMG ADVANCED SETTINGS
// ===================================

function toggleImg2ImgAdvanced() {

  const content =
      document.getElementById(
          'img2imgAdvancedContent'
      );

  const arrow =
      document.getElementById(
          'img2imgAdvancedArrow'
      );

  content.classList.toggle('show');

  arrow.style.transform =
      content.classList.contains('show')
      ? 'rotate(180deg)'
      : 'rotate(0deg)';
}

// ===================================
// IMG2IMG SLIDERS
// ===================================

function updateImg2ImgSlider(type) {

  if (type === 'steps') {

      document.getElementById(
          'img2imgStepsValue'
      ).textContent =
          document.getElementById(
              'img2imgStepsSlider'
          ).value;
  }

  if (type === 'cfg') {

      document.getElementById(
          'img2imgCfgValue'
      ).textContent =
          document.getElementById(
              'img2imgCfgSlider'
          ).value;
  }
}

function updateImg2ImgStrength() {

  const value =
      document.getElementById(
          'img2imgStrengthSlider'
      ).value;

  document.getElementById(
      'img2imgStrengthValue'
  ).textContent =
      (value / 100).toFixed(2);
}

// ===================================
// IMG2IMG GENERATE
// ===================================

async function generateImg2Img() {

    const file =
        document.getElementById(
            'img2imgUpload'
        ).files[0];

    if (!file) {

        alert('Vui lòng chọn ảnh!');
        return;
    }

    const prompt =
        document.querySelector(
            '#tab-img2img .prompt-textarea'
        ).value
        .trim();

    const negativePrompt =
        document.getElementById(
            'img2imgNegativePrompt'
        ).value
        .trim();

    const steps =
        parseInt(
            document.getElementById(
                'img2imgStepsSlider'
            ).value
        );

    const cfg =
        parseFloat(
            document.getElementById(
                'img2imgCfgSlider'
            ).value
        );

    const denoise =
        parseFloat(
            document.getElementById(
                'img2imgStrengthSlider'
            ).value
        ) / 100;

    const generatedImage =
        document.getElementById(
            'img2imgGeneratedImage'
        );

    const placeholder =
        document.getElementById(
            'img2imgPlaceholder'
        );

    const loading =
        document.getElementById(
            'img2imgLoading'
        );

    // loading UI sau này thêm tiếp

    loading.classList.add('show');

    generatedImage.style.display = 'none';

    try {

        const formData = new FormData();

        formData.append('image', file);

        formData.append('prompt', prompt);

        formData.append(
            'negative_prompt',
            negativePrompt
        );

        formData.append('steps', steps);

        formData.append('cfg', cfg);

        formData.append(
            'denoise',
            denoise
        );

        formData.append(
            'model',
            currentImg2ImgModel
        );

        const response =
            await fetch('/img2img', {

                method: 'POST',

                body: formData
            });

        if (!response.ok) {

            throw new Error(
                `HTTP ${response.status}`
            );
        }

        const data =
            await response.json();

        if (data.status !== 'success') {

            throw new Error(
                data.message
                || 'Img2Img failed'
            );
        }

        placeholder.style.display = 'none';

        const finalUrl =
            `${data.image_url}&t=${Date.now()}`;

        console.log(finalUrl);

        generatedImage.src = finalUrl;

        generatedImage.onload = () => {

            console.log("IMAGE LOADED");
        
            loading.classList.remove('show');
        
            generatedImage.style.display = 'inline-block';

            console.log(generatedImage.src);
        
            placeholder.style.display = 'none';
        
            document.getElementById(
                'img2imgActions'
            ).classList.add('show');

            //Thêm lịch sử
            addToHistory(
                generatedImage.src,
                prompt,
                'image'
            );
        };
        
        generatedImage.onerror = () => {
        
            console.log("IMAGE LOAD ERROR");
        
            loading.classList.remove('show');
        
            alert("Không load được ảnh");
        };
    } catch (error) {

        loading.classList.remove('show');

        console.error(error);

        alert(error.message);
    }
}

function downloadImg2Img() {

    const img =
        document.getElementById(
            'img2imgGeneratedImage'
        );

    if (!img.src) {

        alert("Chưa có ảnh!");
        return;
    }

    const link =
        document.createElement('a');

    link.href = img.src;

    link.download = 'img2img.png';

    link.click();
}

function regenerateImg2Img() {

    generateImg2Img();
}

// =============================
// PROMPT MODAL
// =============================

function showPromptModal(text){

    document.getElementById("promptText")
        .innerText = text;

    document.getElementById("promptModal")
        .style.display = "flex";
}

function closeModal(){

    document.getElementById("promptModal")
        .style.display = "none";
}

// đóng khi click nền tối
document.getElementById("promptModal")
    .addEventListener("click", function(e){

        if(e.target === this){
            closeModal();
        }
    });