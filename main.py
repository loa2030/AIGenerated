import json
import random
import requests
import time
import base64
import os

from urllib.parse import urlencode
from fastapi import FastAPI, UploadFile, File, Form
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

app = FastAPI()

# ===================================
# STATIC
# ===================================

app.mount("/static", StaticFiles(directory="static"), name="static")

COMFYUI_SERVER = "http://127.0.0.1:8188"
COMFYUI_DIR = r"C:\Users\PC\Downloads\ComfyUI_windows_portable\ComfyUI"

WORKFLOWS = {
    "Pixel Art": "workflows/txt2img.json",
    "phlong": "workflows/txt_img_phlong.json",
    
    "img2img": "workflows/img2img.json",
    "txt2video": "workflows/txt2video.json"
}

# ===================================
# REQUEST MODEL
# ===================================

class PromptRequest(BaseModel):
    prompt: str
    steps: int = 15
    cfg: float = 8
    size: str = "512x512"
    negative_prompt: str = ""
    workflow: str = "Pixel Art"

class Txt2VideoRequest(BaseModel):
    prompt: str
    negative_prompt: str = ""
    steps: int = 20
    cfg: float = 7
    seconds: int = 2
    size: str = "512x512"
    



# ===================================
# LOAD WEB
# ===================================

@app.get("/", response_class=HTMLResponse)
async def read_index():

    with open("index.html", "r", encoding="utf-8") as f:
        return f.read()


# ===================================
# GENERATE IMAGE
# ===================================

@app.post("/generate")
async def generate_art(request: PromptRequest):

    try:

        print("\n==========================")
        print("PROMPT:", request.prompt)
        print("==========================\n")
        print("\n==========================")
        print("NEG PROMPT:", request.negative_prompt)
        print("==========================\n")

        # ===================================
        # LOAD WORKFLOW
        # ===================================

        workflow_path = WORKFLOWS.get(
            request.workflow,
            "workflows/txt2img.json"
        )

        print("WORKFLOW:", workflow_path)

        with open(workflow_path, "r", encoding="utf-8") as f:
            workflow = json.load(f)

        # ===================================
        # CHECK NODES
        # ===================================

        required_nodes = ["4", "9", "10"]

        for node in required_nodes:

            if node not in workflow:

                return JSONResponse(
                    status_code=500,
                    content={
                        "status": "error",
                        "message": f"Không tìm thấy node {node}"
                    }
                )

        # ===================================
        # POSITIVE PROMPT
        # ===================================

        workflow["9"]["inputs"]["text"] = f"""
{request.prompt},
clean background,
simple colors,
detailed face,
ultra quality
"""

        # ===================================
        # NEGATIVE PROMPT
        # ===================================

        workflow["4"]["inputs"]["text"] = f"""
{request.negative_prompt},
low quality,
blurry,
bad anatomy,
deformed,
extra limbs,
watermark,
text,
distorted face,
messy pixels
"""

        
        # ===================================
        # RANDOM SEED
        # ===================================

        workflow["10"]["inputs"]["seed"] = random.randint(
            1,
            999999999999999
        )

        # ===================================
        # SETTINGS
        # ===================================

        workflow["10"]["inputs"]["steps"] = request.steps
        workflow["10"]["inputs"]["cfg"] = request.cfg

        # size
        width, height = map(int, request.size.split("x"))

        workflow["5"]["inputs"]["width"] = width
        workflow["5"]["inputs"]["height"] = height

        print("SEED:", workflow["10"]["inputs"]["seed"])
        print("STEPS:", request.steps)
        print("CFG:", request.cfg)
        print("SIZE:", width, "x", height)

        # ===================================
        # SEND TO COMFYUI
        # ===================================

        print("\nSending to ComfyUI...\n")

        response = requests.post(
            f"{COMFYUI_SERVER}/prompt",
            json={"prompt": workflow}
        )

        print("STATUS:", response.status_code)

        if response.status_code != 200:

            print("COMFYUI ERROR:")
            print(response.text)

            return JSONResponse(
                status_code=500,
                content={
                    "status": "error",
                    "message": "ComfyUI không phản hồi"
                }
            )

        data = response.json()

        print("COMFYUI RESPONSE:")
        print(data)

        prompt_id = data.get("prompt_id")

        if not prompt_id:

            return JSONResponse(
                status_code=500,
                content={
                    "status": "error",
                    "message": "Không nhận được prompt_id"
                }
            )

        # ===================================
        # WAIT RESULT
        # ===================================

        print("\nWaiting image...\n")

        for i in range(120):

            history_response = requests.get(
                f"{COMFYUI_SERVER}/history/{prompt_id}"
            )

            if history_response.status_code != 200:

                print("History request failed")
                time.sleep(1)
                continue

            try:

                history = history_response.json()

            except Exception as e:

                print("JSON ERROR:", e)
                time.sleep(1)
                continue

            if prompt_id in history:

                outputs = history[prompt_id].get("outputs", {})

                print("OUTPUTS:", outputs)

                for node_id, node_output in outputs.items():

                    if "images" in node_output:

                        image = node_output["images"][0]

                        filename = image["filename"]
                        subfolder = image.get("subfolder", "")
                        folder_type = image.get("type", "output")

                        image_url = (
                            f"{COMFYUI_SERVER}/view?"
                            f"filename={filename}"
                            f"&subfolder={subfolder}"
                            f"&type={folder_type}"
                        )

                        print("\nIMAGE DONE")
                        print(image_url)

                        return {
                            "status": "success",
                            "image_url": image_url
                        }

            print(f"Waiting... {i + 1}s")
            time.sleep(1)

        # ===================================
        # TIMEOUT
        # ===================================

        return JSONResponse(
            status_code=500,
            content={
                "status": "error",
                "message": "Timeout sau 120 giây"
            }
        )

    except Exception as e:

        print("\nPYTHON ERROR")
        print(str(e))

        return JSONResponse(
            status_code=500,
            content={
                "status": "error",
                "message": str(e)
            }
        )

# ===================================
# GENERATE VIDEO
# ===================================

@app.post("/generate-video")
async def generate_video(request: Txt2VideoRequest):

    try:

        width, height = map(int, request.size.split("x"))
        batch_size = request.seconds * 8

        print("\n==========================")
        print("=== TXT2VIDEO ===")
        print("==========================")
        
        print("PROMPT:", request.prompt)
        print("NEGATIVE:", request.negative_prompt)

        print("STEPS:", request.steps)
        print("CFG:", request.cfg)

        print("SIZE:", width, "x", height)

        print("SECONDS:", request.seconds)
        print("FPS:", 8)

        print("TOTAL FRAMES:", batch_size)

        # ===================================
        # LOAD WORKFLOW
        # ===================================

        with open(
            "workflows/txt2video.json",
            "r",
            encoding="utf-8"
        ) as f:

            workflow = json.load(f)

        # ===================================
        # PROMPT
        # ===================================

        workflow["4"]["inputs"]["text"] = request.prompt

        # ===================================
        # NEGATIVE
        # ===================================

        workflow["5"]["inputs"]["text"] = f"""
{request.negative_prompt},
low quality,
blurry,
bad anatomy,
deformed,
extra limbs,
watermark,
text,
flicker
"""

        # ===================================
        # RANDOM SEED
        # ===================================

        workflow["8"]["inputs"]["seed"] = random.randint(
            1,
            999999999999
        )

        # ===================================
        # SETTINGS
        # ===================================

        workflow["8"]["inputs"]["steps"] = request.steps

        workflow["8"]["inputs"]["cfg"] = request.cfg

        # ===================================
        # SIZE
        # ===================================

        width, height = map(
            int,
            request.size.split("x")
        )

        workflow["9"]["inputs"]["width"] = width

        workflow["9"]["inputs"]["height"] = height

        # ===================================
        # VIDEO LENGTH
        # ===================================

        fps = 8

        batch_size = request.seconds * fps

        workflow["9"]["inputs"]["batch_size"] = batch_size

        print("SECONDS:", request.seconds)
        print("BATCH SIZE:", batch_size)

        # ===================================
        # SEND TO COMFYUI
        # ===================================
        

        response = requests.post(
            f"{COMFYUI_SERVER}/prompt",
            json={"prompt": workflow}
        )

        if response.status_code != 200:

            return JSONResponse(
                status_code=500,
                content={
                    "status": "error",
                    "message": "ComfyUI error"
                }
            )

        data = response.json()

        prompt_id = data["prompt_id"]

        print("PROMPT ID:", prompt_id)

        # ===================================
        # WAIT RESULT
        # ===================================

        for i in range(300):

            history_response = requests.get(
                f"{COMFYUI_SERVER}/history/{prompt_id}"
            )

            history = history_response.json()

            if prompt_id in history:

                outputs = history[prompt_id].get(
                    "outputs",
                    {}
                )

                print(outputs)

                for node_id, node_output in outputs.items():

                    # VHS VIDEO COMBINE
                    if "gifs" in node_output:

                        video = node_output["gifs"][0]

                        filename = video["filename"]

                        subfolder = video.get(
                            "subfolder",
                            ""
                        )

                        folder_type = video.get(
                            "type",
                            "output"
                        )

                        video_url = (
                            f"{COMFYUI_SERVER}/view?"
                            f"filename={filename}"
                            f"&subfolder={subfolder}"
                            f"&type={folder_type}"
                        )

                        print("VIDEO:", video_url)

                        return {
                            "status": "success",
                            "video_url": video_url
                        }

            print(f"Waiting video... {i+1}s")

            time.sleep(1)

        return JSONResponse(
            status_code=500,
            content={
                "status": "error",
                "message": "Video timeout"
            }
        )

    except Exception as e:

        print("\nVIDEO ERROR")
        print(str(e))

        return JSONResponse(
            status_code=500,
            content={
                "status": "error",
                "message": str(e)
            }
        )


# ===================================
# IMG2IMG
# ===================================

@app.post("/img2img")
async def img2img(
    image: UploadFile = File(...),

    prompt: str = Form(...),

    negative_prompt: str = Form(""),

    steps: int = Form(30),

    cfg: float = Form(7),

    denoise: float = Form(0.5),

    model: str = Form(...)
):

    try:

        print("\n=== IMG2IMG ===")
        print("PROMPT:", prompt)

        # ===================================
        # LOAD WORKFLOW
        # ===================================

        with open(
            "workflows/img2img.json",
            "r",
            encoding="utf-8"
        ) as f:

            workflow = json.load(f)

        # ===================================
        # SAVE IMAGE
        # ===================================

        input_filename = "input.png"

        input_path = os.path.join(
            COMFYUI_DIR,
            "input",
            input_filename
        )

        with open(input_path, "wb") as f:

            f.write(await image.read())

        # ===================================
        # PROMPT
        # ===================================

        workflow["5"]["inputs"]["text"] = f"""
{prompt},
pixel art,
16-bit style,
clean background
"""

        # ===================================
        # NEGATIVE
        # ===================================

        workflow["7"]["inputs"]["text"] = f"""
{negative_prompt},
low quality,
blurry,
bad anatomy,
deformed,
extra limbs,
watermark,
text
"""

        # ===================================
        # IMAGE
        # ===================================

        workflow["1"]["inputs"]["image"] = input_filename

        # ===================================
        # SETTINGS
        # ===================================

        workflow["4"]["inputs"]["steps"] = steps

        workflow["6"]["inputs"]["ckpt_name"] = model 

        print("MODEL:", model)
        
        workflow["4"]["inputs"]["cfg"] = cfg

        workflow["4"]["inputs"]["denoise"] = denoise

        workflow["4"]["inputs"]["seed"] = random.randint(
            1,
            999999999999
        )

        print("STEPS:", steps)
        print("CFG:", cfg)
        print("DENOISE:", denoise)

        # ===================================
        # SEND TO COMFYUI
        # ===================================

        response = requests.post(
            f"{COMFYUI_SERVER}/prompt",
            json={"prompt": workflow}
        )

        if response.status_code != 200:

            return JSONResponse(
                status_code=500,
                content={
                    "status": "error",
                    "message": "ComfyUI error"
                }
            )

        data = response.json()

        prompt_id = data["prompt_id"]

        # ===================================
        # WAIT RESULT
        # ===================================

        for i in range(120):

            history_response = requests.get(
                f"{COMFYUI_SERVER}/history/{prompt_id}"
            )

            history = history_response.json()

            if prompt_id in history:

                outputs = history[prompt_id]["outputs"]

                for node_id, node_output in outputs.items():

                    if "images" in node_output:

                        image = node_output["images"][0]

                        filename = image["filename"]

                        subfolder = image.get(
                            "subfolder",
                            ""
                        )

                        folder_type = image.get(
                            "type",
                            "output"
                        ).replace("?", "")

                        
                        params = urlencode({
                            "filename": filename,
                            "subfolder": subfolder,
                            "type": folder_type
                        })

                        image_url = f"{COMFYUI_SERVER}/view?{params}"
                        print("FOLDER TYPE:", folder_type)
                        print("IMAGE URL:", image_url)

                        return {
                            "status": "success",
                            "image_url": image_url
                        }

            time.sleep(1)

        return JSONResponse(
            status_code=500,
            content={
                "status": "error",
                "message": "Timeout"
            }
        )

    except Exception as e:

        print("IMG2IMG ERROR:", str(e))

        return JSONResponse(
            status_code=500,
            content={
                "status": "error",
                "message": str(e)
            }
        )