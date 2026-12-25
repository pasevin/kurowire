"""Records the score again: a music model hears it as score.py plays it, and plays it with better instruments.

    python score.py out/guide.wav --music
    cd <ACE-Step-1.5> && uv run python <here>/takes.py <here>/out/guide.wav <here>/out/takes 53 57
    python score.py --take out/takes/take-53.wav --after out/takes/take-57.wav

ACE-Step 1.5 (https://github.com/ace-step/ACE-Step-1.5, MIT) starts from the recording with some noise over it, not from
noise alone. So it keeps the notes, the chords and every beat where the film has them. NEAR says how much: at 0.4 it is
new instruments in the same room, and at 0.47 it keeps to more of the chords; below 0.3 it forgets them. Each number is a
take: of 54 the film has number 53 up to where everything stops, and number 57 from there on.
"""

import os
import sys
import wave

guide, folder, *seeds = sys.argv[1:]
with wave.open(guide) as sound:
    LONG = round(sound.getnframes() / sound.getframerate())
sys.path.insert(0, os.getcwd())
from acestep.handler import AceStepHandler  # noqa: E402
from acestep.inference import GenerationConfig, GenerationParams, generate_music  # noqa: E402
from acestep.llm_inference import LLMHandler  # noqa: E402

NEAR = 0.47
WANTED = (
    "Elegant neoclassical electronica, instrumental. Expressive grand piano, strings, soft analog plucks, deep clean bass, "
    "punchy modern drums, lots of space, hopeful and determined. High fidelity, polished, balanced master."
)
os.makedirs(folder, exist_ok=True)
player = AceStepHandler()
player.initialize_service(project_root=os.getcwd(), config_path="acestep-v15-turbo", device="auto")
# Its own way on a Mac (MLX) leaves `cover_noise_strength` out.
player.use_mlx_dit = False
for seed in map(int, seeds or ["53", "57"]):
    take = generate_music(
        player,
        LLMHandler(),
        GenerationParams(
            task_type="cover",
            src_audio=os.path.abspath(guide),
            audio_cover_strength=1.0,
            cover_noise_strength=NEAR,
            caption=WANTED,
            lyrics="[Instrumental]",
            instrumental=True,
            bpm=120,
            keyscale="D minor",
            timesignature="4",
            duration=LONG,
            thinking=False,
            seed=seed,
        ),
        GenerationConfig(batch_size=1, use_random_seed=False, seeds=[seed], audio_format="wav"),
        save_dir=folder,
    )
    if not take.success:
        raise SystemExit(take.error)
    os.replace(take.audios[0]["path"], f"{folder}/take-{seed}.wav")
    print(f"{folder}/take-{seed}.wav", flush=True)
