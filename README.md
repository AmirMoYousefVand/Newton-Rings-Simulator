# Newton’s Rings Simulator

Measure Newton’s rings with a traveling microscope and infer the lens curvature from your own observations.

[Windows download](https://github.com/AmirMoYousefVand/Newton-Rings-Simulator/releases/latest) · [Release notes](RELEASE_NOTES.md) · [فارسی](#راهنمای-فارسی) · [Issues](https://github.com/AmirMoYousefVand/Newton-Rings-Simulator/issues)

![Newton’s Rings Simulator desktop interface](docs/preview.png)

## Download and run

1. Get [`Newton_Rings_Simulator.exe`](https://github.com/AmirMoYousefVand/Newton-Rings-Simulator/releases/download/v1.0.0/Newton_Rings_Simulator.exe) from [Releases](https://github.com/AmirMoYousefVand/Newton-Rings-Simulator/releases/latest).
2. Run it on Windows x64. The standalone build includes its Python runtime.
3. Switch languages from the window header, or open it from the [CFU laboratory](https://github.com/AmirMoYousefVand/Virtual-Physics-Laboratory).

## Features

- **Thin-film optics** · Adjust wavelength, refractive index, central gap and lens curvature in reflection or transmission.
- **Traveling microscope** · Use eyepiece zoom, vernier readouts and dark-ring steps to record left and right positions.
- **Data and lessons** · Fit squared ring diameters, compare model predictions, export CSV, and explore the interactive presentation.

English and Persian are available in the app, with a mirrored layout for Persian.

## Run from source

Use Python 3.11 or later on Windows.

```powershell
python -m pip install -r requirements.txt
python main.py
python -m unittest -v test_film
```

To generate the standalone executable, install PyInstaller and run `python -m PyInstaller --noconfirm Newton_Rings_Simulator.spec`. The build output is in `dist/`.

## راهنمای فارسی

<div dir="rtl" lang="fa">

**شبیه‌ساز حلقه‌های نیوتون**

حلقه‌های نیوتون را با میکروسکوپ متحرک اندازه بگیرید و شعاع انحنای عدسی را از داده‌های خود برآورد کنید.

تداخل بازتابی و عبوری، ورنیه و چشمی، ثبت دو سوی حلقه، برازش مربع قطر، CSV و ارائهٔ آموزشی.

فایل [`Newton_Rings_Simulator.exe`](https://github.com/AmirMoYousefVand/Newton-Rings-Simulator/releases/download/v1.0.0/Newton_Rings_Simulator.exe) را از Releases دریافت کنید و در ویندوز ۶۴ بیتی اجرا کنید. زبان از سربرگ برنامه تغییر می‌کند.

کد برنامه تحت [مجوز MIT](LICENSE) منتشر شده است.

</div>

## License and credits

The application code is licensed under the [MIT License](LICENSE). The bundled fonts use the SIL Open Font License 1.1. See [Vazirmatn](assets/fonts/Vazirmatn-OFL.txt) and [Space Grotesk](assets/fonts/SpaceGrotesk-OFL.txt).


## Contributors and contact

Maintainer · **Amir Mohammad Yousefvand**, Farhangian University, Shahid Bahonar Campus, Arak.
Release engineering, interface refinements, verification and documentation assistance · **OpenAI Codex**.

Use [GitHub Issues](https://github.com/AmirMoYousefVand/Newton-Rings-Simulator/issues) for bugs, questions, and feedback.
