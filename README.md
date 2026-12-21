# Newton's rings Simulator

Offline Windows desktop simulator for the CFU Virtual Laboratory. Switch between English and Persian in the window header. The microscope, optical bench, intensity and wave views, measurements, calculations and presentation share one experiment state.

شبیه‌ساز رومیزی آزمایشگاه مجازی دانشگاه فرهنگیان. زبان فارسی و انگلیسی از سربرگ انتخاب می‌شوند. برای ثبت داده، مرتبهٔ تاریک را انتخاب کنید، تار چلیپایی را به محل موردنظر ببرید و خواندهٔ ورنیه را ثبت کنید.

## Run and verify

```powershell
python -m pip install -r requirements.txt
python main.py
python -m unittest -v test_film
python -m PyInstaller --noconfirm Newton_Rings_Simulator.spec
```

The frozen executable is dist/Newton_Rings_Simulator.exe. The original HTML prototype is included as the feature reference.

## Optical model

The simulation assumes normal incidence, a thin film, and one relative phase reversal in the reflected beams. The display uses normalized intensity and a lower transmission contrast to represent its strong direct beam. White light combines sampled visible wavelengths and uses 550 nm as the reference for selecting orders. Readings are quantized to 1 μm, so fit estimates reflect instrument precision. The Newton model uses the exact lens sagitta in the eyepiece and the standard small-sagitta equation in the lab analysis.

[Thin-film interference and Newton’s rings](https://mochizuki-tus.github.io/UnivPhys_Textbook_EN/ch16_interference.html) · [Optics II, air wedge and fringe width](https://nou.edu.ng/coursewarecontent/PHY%20306.pdf#page=63)
