# Newton’s Rings Simulator

[Open in browser](https://amirmoyousefvand.github.io/Newton-Rings-Simulator/?lang=en) · [Windows releases](https://github.com/AmirMoYousefVand/Newton-Rings-Simulator/releases) · [فارسی](README-fa.md) · [Release guide](RELEASE_NOTES.md)

An interactive thin-film optics lab. Inspect the air or liquid film between a plano-convex lens and a flat plate, align a traveling microscope with dark rings, and recover the lens curvature from your readings.

![Browser workbench screenshot](docs/web-en.png)

Desktop preview · [PNG](docs/preview.png)

- [Start using the laboratory](#start-using-the-laboratory)
- [Capabilities](#capabilities)
- [How the model works](#how-the-model-works)
- [Suggested lab procedure](#suggested-lab-procedure)
- [Source and build](#source-and-build)
- [License and assets](#license-and-assets)
- [Contributors](#contributors)
- [Support and repository](#support-and-repository)

## Start using the laboratory

### Browser

The static site runs directly in a current browser with no installation. It adapts to phones, tablets and desktops in portrait and landscape. Use the language control for Persian RTL or English LTR. Drag the marked schematic controls by touch or mouse, or use the corresponding keyboard and numeric inputs.

Open the [Classic Persian tab](https://amirmoyousefvand.github.io/Newton-Rings-Simulator/?lang=en&view=classic) to use the original experiment, instruments, measurements and lessons directly within the browser workbench. The [full-page original](https://amirmoyousefvand.github.io/Newton-Rings-Simulator/newton-rings.html) is also available.

For development or offline review, run `python -m http.server 8000 --directory docs` · [localhost:8000](http://localhost:8000/)


### Windows

Download [`Newton_Rings_Simulator.exe`](https://github.com/AmirMoYousefVand/Newton-Rings-Simulator/releases/download/v1.0.0/Newton_Rings_Simulator.exe) · [v1.0.0](https://github.com/AmirMoYousefVand/Newton-Rings-Simulator/releases/tag/v1.0.0)

Run the downloaded EXE on 64-bit Windows. The portable build includes its runtime.

## Capabilities
- **Optics.** Sodium and laser presets or a custom wavelength, sampled white illumination, adjustable lens curvature, central gap and film index, and complementary reflection and transmission.
- **Instrument.** Eyepiece with zoom, crosshair, full-screen observation and snap to either side of a selected minimum. The desktop vernier presents microscope movement and readout on the same scale.
- **Apparatus.** Beam splitter, lamp, glass plate, lens and traveling microscope. Drag instrument handles to adjust the reading or optical geometry. Compare the center-line intensity and the wave phase demonstration.
- **Data.** Store left and right readings at a shared order, calculate diameters, generate practice datasets, and export readings to CSV.
- **Analysis.** Fit $D^2$ against order, inspect the intercept and coefficient of determination, estimate wavelength or radius, and compare differences for an order separation $p$.
- **Teaching.** Desktop and browser offer guided theory, measurement procedure and notes on white illumination, liquids, optical testing and departures from ideal alignment. The Classic Persian tab contains the original workbench, illustrated article and eight-slide presentation.

The six Windows tabs are **Eyepiece**, **Apparatus**, **Intensity & Waves**, **Measurements**, **Calculations** and **Presentation**. The instrument activities include backlash and repeatability. The browser places the live wave plot alongside the interactive schematic.




## How the model works

At radius $r$, a lens with curvature radius $R$ yields film thickness $t=t_0+r^2/(R+\sqrt{R^2-r^2})$. One reflected ray gains a relative phase reversal of $\pi$. At normal incidence the reflected minimum has $2nt=m\lambda_0$. A true zero-gap contact is dark in reflection. Transmission minima are displaced by a half order, and the displayed contrast is normalized.

For small $r/R$, $D_m^2pprox4R(m\lambda_0/n-2t_0)$. The constant gap appears in the intercept. When comparing orders $m$ and $m+p$, the squared-diameter difference cancels that constant term. Rendering and minimum placement use the spherical geometry, while the educational slope estimate uses the small-sagitta linear approximation.

[Interference in thin films](https://openstax.org/books/university-physics-volume-3/pages/3-5-interference-in-thin-films)


## Suggested lab procedure

Set the source, medium and reflection mode. Choose a ring order, align and record its left and right points, and repeat for several orders. Use the fitted slope to estimate the radius. Change the central gap, start a fresh run, and compare intercepts. Approach real microscope measurements from a consistent direction to reduce backlash.

## Source and build

`physics/film.py` contains the film model, exact minimum position and linear fit. `ui/` contains the desktop workbench, drawing and lesson material. `docs/newton-rings.html` is the renamed and adapted original, with its supporting fonts, stylesheet and math renderer in `docs/web-assets/`.

Use Python 3.11 with Tk available. These commands install the listed dependencies in a local virtual environment:

```powershell
git clone https://github.com/AmirMoYousefVand/Newton-Rings-Simulator.git
cd Newton-Rings-Simulator
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
.venv\Scripts\python main.py
.venv\Scripts\python -m unittest -v test_film
```

To rebuild the Windows executable:

```powershell
.venv\Scripts\python -m pip install pyinstaller
.venv\Scripts\python -m PyInstaller --noconfirm Newton_Rings_Simulator.spec
```

Output files are placed under `dist/`.


## License and assets

The application code is distributed under the [MIT License](LICENSE). Vazirmatn and Space Grotesk are distributed under the SIL Open Font License 1.1. Browser dependencies retain their notices under `docs/web-assets/`.

## Contributors

- **Amir Mohammad Yousefvand** — project author and maintainer.
- **OpenAI Codex** — web implementation, documentation and verification assistance.

## Support and repository

Use [GitHub Issues](https://github.com/AmirMoYousefVand/Newton-Rings-Simulator/issues) to provide reproduction steps, locale, OS/browser version, viewport size and expected behavior. [Project repository](https://github.com/AmirMoYousefVand/Newton-Rings-Simulator)
