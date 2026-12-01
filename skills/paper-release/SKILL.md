---
name: paper-release
description: 论文开源发布的固定流程与待办清单：预印本 PDF 与 arXiv 源码包、GitHub 代码仓库（README 与 Quick Start）、Hugging Face 权重与数据集、FudanCVL 项目主页（网页设计参照 Objev 主页），以及每一步的许可判断和复现校验。用户说"发布论文""开源代码/权重/数据集""传到 Hugging Face""建 FudanCVL/<项目> 仓库""加 Quick Start""准备/提交 arXiv 版本""arXiv 编译报错"时使用。
---

# 论文开源发布

发布物按顺序推进：论文 PDF、代码、权重、数据集、主页链接。每个发布物都要先核对许可、清理内部痕迹、复现校验，然后才推到公开位置。
已经公开的东西删不干净。推送公开仓库或 Hugging Face 之前，要有用户对这一项的明确授权，比如"push 一下""数据可以开源了"；用户只要求"准备"时，停在本地给他看。

## 参考样板

新项目照这两个已发布的样板做，先读样板再动手，结构、措辞和视觉风格保持一致。

| 发布物 | 线上 | 本地源 |
|---|---|---|
| 项目主页 | https://fudancvl.github.io/robotics/objev/ | 本仓库 `objev/index.html`、`objev/static/objev.js` |
| 站点首页 | https://fudancvl.github.io/robotics/ | 本仓库 `index.html`、`README.md` |
| 代码仓库 | https://github.com/FudanCVL/Objev | GitHub 上的 README、`objev/`、`scripts/`、`docs/DATA.md`、`pyproject.toml` |
| 权重与数据集 | https://huggingface.co/FudanCVL/Objev 、https://huggingface.co/datasets/FudanCVL/Objev-Bench | 模型卡和数据集卡片 |
| 预印本 | https://github.com/FudanCVL/Objev/blob/main/Objev.pdf | FudanCVL 模板，单栏，源文件在研究仓库的 `paper_fudancvl/` |
| 论文模板 | https://github.com/XWorld-Team/FudanCVL_Templet （私有仓库，需要 XWorld-Team 成员权限） | `FudanCVL.cls`、`assets/`（logo 和标题字体）、`main.tex` 示例 |

## 待办清单

开工时把下面的清单放进任务列表，逐项完成；每项都有对应的校验，校验通过才算完成。用户没要求的项（比如数据集）先问是否发布，不默认跳过。

1. 许可盘点：代码、权重、数据集各定一个许可，告诉用户。
2. 预印本：先下载模板 `git clone https://github.com/XWorld-Team/FudanCVL_Templet.git`（模板只从这个仓库取最新版，不从旧项目里复制），再建 `paper_fudancvl/`，单栏编译零报错，设置 PDF 元数据，导出 teaser。
   - arXiv 源码包按第 2.1 节打包，先在本地按 arXiv 的参数测试，包括模拟它自动删文件，然后再交给用户上传。
3. GitHub 仓库：建 `FudanCVL/<Project>`，放 PDF、teaser、README（标题、作者、机构、徽章、TL;DR、Release 清单、Citation）。
4. 代码：独立包，加上评测和训练脚本、`pyproject.toml`、LICENSE、`demo.py` 和数据格式说明；Quick Start 实际跑通；和论文存档对照，先冒烟，再全量。
5. 权重：转 safetensors，上传 HF，写模型卡，逐文件核对大小。
6. 数据集：按论文口径导出，改写路径，写数据集卡片，用发布文件复现论文分数，上传并核对。
   - 权重和数据集都发布后，在 FudanCVL 下建一个同名的 Hugging Face collection，把它们收进去：`create_collection(namespace="FudanCVL", exists_ok=True)`，再 `add_collection_item`。
7. 项目主页：按第 7 节做新页面，或者给已有页面补链接；本地预览并截图检查。
8. 站点首页和 robotics README 加上这个项目，其他项目页的 More Projects 菜单也加上它。
9. 回到 README 的 Release 清单，把完成的项勾上；论文 PDF 里的主页、GitHub 和 HF 链接要和实际地址一致。
10. 汇报：按第 8 节。

## 0. 身份与凭据

- git 提交用作者本人与 GitHub 账号绑定的身份，用仓库级 `git config` 设置。提交信息不加 AI 署名或 `Co-Authored-By` 行。
- 发现历史提交的作者错了（例如出现 AI 共同作者），先问用户，同意后用 `git filter-branch` 改写作者和提交信息，再 `push --force-with-lease`。本地有其他会话未推送的提交时，先 `merge --ff-only` 把它并进来，不要直接 `reset --hard`。
- Hugging Face token 由用户在会话里给出。写入 FudanCVL org 需要 org 的 `repo.write` 细粒度权限。token 只在单条命令里通过 `HF_TOKEN` 环境变量使用，不打印、不写文件、不读其他项目存的 token。返回 403 时请用户去补权限。

## 1. 许可盘点（发布前一次做完）

| 对象 | 看什么 |
|---|---|
| 代码 | 自写代码用 Apache-2.0；拷入的第三方代码保留原许可和出处，能用几十行重写的就不要整包拷进来 |
| 权重 | 底座模型许可（如 Qwen3.5 是 Apache-2.0），以及训练集里有没有非商用或相同方式共享的数据（如 MeViS、LV-VIS 是 CC BY-NC-SA）。课题组默认用 CC BY-NC-SA 4.0，声明仅限非商业研究使用，并要求使用者同时遵守底座和训练数据集的许可 |
| 数据集 | 标注由谁产生：程序生成、人工标注，还是闭源模型生成。原始图像和视频默认不再分发，只给来源 ID 和目录约定；我们自己切或缩放的衍生媒体，在卡片里注明来源许可。课题组默认用 CC BY-NC-SA 4.0，措辞照 MeViS、OmniAVS：仅限非商业研究使用，并列出引用的原始数据集，要求使用者同时遵守它们的许可 |

逐个来源查官方 README 或 LICENSE 里的数据许可，查不到的记为“未声明”。任何来源是 SA 许可，或来源许可未声明时，都按 CC BY-NC-SA 4.0 处理。结论用一句话告诉用户，偏离课题组默认许可时让用户定。

## 2. 论文 PDF

- 开源版不能影响投稿版的任何文件，包括 tex、bib、图和 Overleaf 同步。做法是在项目根目录下单独建一个和 `paper/` 平级的 `paper_fudancvl/`：
  - 从投稿版复制 `sec/`、`tab/`、`fig/`、`main.bib`、`preamble.tex` 的独立副本，再从模板仓库 `git clone https://github.com/XWorld-Team/FudanCVL_Templet.git`（已有克隆就先 `git pull`，用最新版）拷入 `FudanCVL.cls` 和 `assets/`；
  - 之后两边各改各的，不软链接，也不用 `../paper/` 引用投稿版的文件；
  - 在项目 `AGENTS.md` 里写明：这个目录不推 Overleaf，改投稿版时不动它。
- 标题区照模板 `main.tex` 的写法：`\author[<机构号>]{...}`、`\affiliation[<号>]{...}`，通讯作者用 `\contribution` 标注，用 `\metadata[Homepage]`、`\metadata[GitHub]`、`\metadata[Hugging Face]`、`\metadata[Email]` 列出链接，填的都是真实的发布地址；摘要交给模板的 `\abstract{...}`，附录前用 `\beginappendix`。模板里只改内容，不改 `FudanCVL.cls`。
- 开源版是单栏：FudanCVL 模板默认就是单栏，不加 `twocolumn`。投稿版里的 `figure*` 和 `table*` 要改成普通浮动体，过长的 `\texttt` 提示词要能断行。
- 从投稿版改成 FudanCVL 模板时改动要小：正文、图、表、引用的内容一律不动，只解决换模板带来的排版问题（单栏宽度、浮动体位置、过宽的表和长公式、断行）。
- 浮动体排版规则：
  - 图和表只放在页面顶部，不夹在正文段落中间，也不放在页底。在 preamble 里把 `figure`、`table`、`figure*`、`table*` 统一重定义成 `[!tp]`，并放宽浮动比例：
    ```latex
    \renewcommand{\topfraction}{0.9}\renewcommand{\textfraction}{0.07}\renewcommand{\floatpagefraction}{0.8}
    \setcounter{topnumber}{4}\setcounter{totalnumber}{6}
    \makeatletter
    \renewenvironment{figure}[1][]{\@float{figure}[!tp]}{\end@float}
    \renewenvironment{table}[1][]{\@float{table}[!tp]}{\end@float}
    \renewenvironment{figure*}[1][]{\@float{figure}[!tp]}{\end@float}
    \renewenvironment{table*}[1][]{\@float{table}[!tp]}{\end@float}
    \makeatother
    ```
  - 每个图表最好和正文第一次引用它的地方在同一页，最晚在下一页的顶部。做法是把浮动体的源码挪到第一次引用它的那一段前后，不靠 `[h]` 硬塞。
  - 编译后把 PDF 逐页渲染成图片检查：每个图表是否在页顶，是否和第一次引用同页或在下一页，有没有出现只有一两个浮动体的半空页、图表顺序和编号是否一致。不合格的就调整浮动体在源码里的位置，再重新编译检查。
  - 图表多的附录不要凭感觉一次挪一批：挪动会改变后面所有图表的页码，批量挪动常常让更多图表离引用更远。做法是在 preamble 临时包一层 `\Cref`/`\cref`，把每次引用所在的页码写进 aux（用 `\LetLtxMacro` 保存原命令，用 `\DeclareRobustCommand` 重定义，图注里也能用），编译后对比每个图表的页码和引用页码；然后逐个把离引用两页以上的图表试放到引用段前后的几个段落边界，每试一次编译一次，只保留让"离引用两页以上的图表数"下降的位置。这层包装只放在临时副本里，不进源文件。
- 图和图注之间的间距：
  - 投稿版常在 `\includegraphics` 后面加负的 `\vspace`。换成单栏后图变大，图注会压到坐标轴标题或图例上。
  - 检查方法：用 `pdftotext -bbox` 找到每个 `Figure N` 的位置，按 150 dpi 裁出图注上方约 70 pt 的区域，拼成一张图逐个看。
  - 压到的就把负间距改小或改成 `1mm`，改完重新裁图确认。
- 手画的 TikZ 流程图：
  - 文字不能顶到框或梯形的边上，标签不能压到别的框、线或图例。
  - 箭头线统一用一个 style，线宽不低于 0.8 pt。0.55 pt 这种细线在屏幕上会因为像素取整显得有粗有细，虽然 PDF 里线宽完全相同。
  - 检查时按 220 dpi 和 110 dpi 各渲染一次看。
- 在 `\hypersetup` 里设置 `pdftitle` 和 `pdfauthor`，零报错编译后再复制。
- 文件放在仓库根目录，命名为 `<Project>.pdf`。另外从 PDF 裁一张 300 dpi 的 teaser 放进 `assets/teaser.png`。

## 2.1 arXiv 提交

arXiv 版和 GitHub 上的 `<Project>.pdf` 用同一份源码，`paper_fudancvl/` 是唯一的源头。每次改论文，都要同时改 `paper_fudancvl/` 和 arXiv 包，再确认两边编译结果逐页一致。

**打包**
- 在临时目录里复制一份 `paper_fudancvl/`，按 arXiv 的参数编译一次，用 `-recorder` 生成的 `.fls` 里的 INPUT 列表确定实际用到的文件，只打包这些文件。
- 用 `arxiv_latex_cleaner` 去掉注释。它会误删两类文件，删完要补回：
  - 字体文件（`.tfm`、`.ttf`、`.enc`）；
  - 文件名由宏拼出来的图片，比如 TikZ `\foreach` 里的 `crowd\f.jpg`。
- 打包前 `grep` 一遍 `%`，确认没有内部备注、TODO、审稿意见或绝对路径。
- 用不到的宏（比如自动生成的 `numbers.tex` 里没被引用的数字）可以删掉，以免泄露没写进论文的实验结果。
- 包是 `.tar.gz`，文件直接放在压缩包根目录，外面不要再套一层文件夹。另外写一份 `SUBMISSION.md`，列出表单要填的内容：
  - 标题、作者、分类（如 cs.CV）；
  - Comments：页数，加上主页、代码、数据链接；
  - 纯文本摘要：宏要展开（`\samtwo` 写成 SAM 2.1，`$\times$` 写成 x），不超过 1920 个字符。

**arXiv 会删掉它认为没用的文件**

arXiv 新版投稿流程（Submission v1.5）的 Review Files 页会静态扫描源码，凡是没有被直接写明文件名引用的文件，都会被自动勾选删除。删掉之后编译失败，报错却往往看起来不相干。

- 它只认识这几种引用：`\documentclass`、`\usepackage`、`\input{...}`、`\include{...}`、`\includegraphics{...}`、`\bibliography{...}`，而且文件名必须直接写出来。
- 下面这些引用方式它认不出来，打包前都要改掉：
  - `\csname @@input\endcsname generated/tab.tex` 这类原语读入：把文件内容直接写进正文。
  - 由宏或 `\foreach` 拼出来的文件名：展开成每个文件单独一行。
  - `\bibliography` 对应的 `.bbl`：把 `.bbl` 的内容（`thebibliography` 环境）直接贴到 `main.tex` 里原来 `\bibliographystyle`、`\bibliography` 两行的位置，删掉 `.bbl`，也不打包 `.bib`。
- 模板的标题字体（`optimistic.tfm`、`Optimistic.ttf`、`T1-WGL4.enc`）是 `\DeclareFontShape` 和 `\pdfmapline` 加载的，没法让扫描认出来。所以：
  - 上传后提醒用户在 Review Files 页点 **Keep All**，确认这三个字体文件没被勾选删除，再点 Accept and Continue。
  - arXiv 包里的 `FudanCVL.cls` 改成带保底的写法：字体文件在就用原字体，不在就换成 TeX Live 自带的 Helvetica 粗体（`phvb8t`，arXiv 和本机都有，不用另装字体包），保证编译不失败。不改原模板，只改 arXiv 包里的副本：
    ```latex
    \DeclareFontFamily{T1}{optimistic}{}
    \pdfmapline{+optimistic < Optimistic.ttf <T1-WGL4.enc}
    \newif\iffcvl@opt
    \IfFileExists{./optimistic.tfm}{\fcvl@opttrue}{}
    \iffcvl@opt
    \DeclareFontShape{T1}{optimistic}{m}{n}{<-> s * [0.88] ./optimistic}{}
    \else
    \DeclareFontShape{T1}{optimistic}{m}{n}{<-> s * [0.80] phvb8t}{}
    \fi
    ```
  - 写这段时注意三点：
    - 字体名带 `./` 前缀，直接按路径打开，不走字体搜索路径；
    - `\DeclareFontShape` 不能放进 `\IfFileExists{...}{...}` 的参数里，所以用 `\newif` 开关来选；
    - pdfTeX 没有 `\suppressfontnotfounderror`，不要用。

**本地按 arXiv 的方式测试**

每个包上传前都在一个全新的目录里解压，用 arXiv 的参数连续编译三遍：
```bash
pdflatex -interaction=batchmode -recorder -no-parse-first-line -file-line-error main.tex
```
- 每一遍都统计错误数、`Citation ... undefined` 和 `Reference ... undefined` 的条数。第一遍有未定义很正常，第二遍起必须是 0。
- 模拟 arXiv 删文件：再解压一份，删掉所有没有被直接写明文件名引用的文件，至少要删掉三个字体文件，然后编译。必须 0 错误，只允许标题字体变成 Helvetica。
- 用 `pdftoppm -r 40` 把两份 PDF 渲染成图片，和发布版 PDF 逐页比对，保留字体文件的那份必须完全一致。

**看懂 arXiv 的报错**
- arXiv 报"引用未定义""交叉引用未定义"时，先在完整日志里找 `Emergency stop`、`I can't find file`、`File ... not found`。通常是前面有文件被删，第一遍编译就中止了，`.bbl` 没读到，也没跑第二遍，未定义只是连带的结果。
- 报 `Metric (TFM) file not found` 也是字体文件被删了，不是 arXiv 找不到路径。
- 让用户贴完整的处理日志和 Review Files 页的文件列表，不要只贴最上面的摘要。

**上传步骤**（发给用户）
1. 在 Add Files 页删掉所有旧文件，上传新的 `.tar.gz`。
2. 在 Review Files 页点 Keep All，确认字体文件没被勾选，再点 Accept and Continue。
3. 在 Process 页编译通过后，到 Preview 页看首页标题用的是不是原字体。

拿到 arXiv 编号后，把 README、项目主页、站点首页和 HF 卡片里的 Paper 链接和 BibTeX 改成 arXiv 的地址，推送前问用户。

## 3. GitHub 仓库与 README

- 建仓库：`gh repo create FudanCVL/<Project> --public --description "<论文题目>" --homepage <主页>`，本地克隆放在临时目录，不要嵌进研究仓库。
- README 的固定结构：
  1. `# <题目>`
  2. 作者一行，通讯作者标 `<sup>✉</sup>`；机构另起一行，用斜体
  3. shields 徽章：Project Page、Paper（PDF）、Hugging Face Model、Hugging Face Dataset
  4. teaser 图，图下用 `> **TL;DR:** ...` 写一句话，不写长篇介绍
  5. `## Release` 清单：没有发布的项不打勾，发布并校验后才勾上
  6. Installation、Quick Start、Evaluation、Training、License、Citation
- 不编造链接，例如作者主页。没有确认的地址不写进去。
- 通讯作者在所有地方都用信封标记，样式统一：论文里照 Objev 预印本的写法（见下方代码），README 和 HF 卡片里用 `<sup>✉</sup>`，网页上用同一个线性信封 SVG（`<sup class="mail" title="Corresponding author">`，颜色取强调色）。项目页、README、模型卡里凡是列出作者的地方都要带，不能有的有、有的没有。
  ```latex
  \usepackage[misc]{ifsym}
  \DeclareRobustCommand{\corresponding}{\text{\normalfont\Letter}} % corresponding-author mark, used in superscripts
  \author[1]{Kaining Ying}
  \author[1,\corresponding]{Henghui Ding}
  \affiliation[1]{Fudan University, China}
  \contribution[\corresponding]{Corresponding author}
  ```

## 4. 代码

代码风格照 FudanCVL/Objev 仓库：
- 目录结构：
  - `<project>/`：Python 包，放模型和数据读取；
  - `scripts/`：只放 `evaluate.py` 和 `train.py` 两个入口；
  - 根目录：`demo.py`、`pyproject.toml`、`LICENSE`；
  - `docs/`：数据格式说明。
- 写法：代码短而直接，没有配置系统，没有注册表或工厂类，也没有兼容旧格式的分支。参数都走 argparse；模块开头的 docstring 写用途和运行命令；注释只解释不显然的约定，比如"读出层的第 0、1 行分别是 yes 和 no"。
- 公开接口尽量少：一个模型类，`from_pretrained`、`save` 和一个面向用户的打分函数，输入用普通的 Python 类型（PIL 图像、字符串、框的列表），不要求用户构造内部数据结构。

- 先确认产出发布权重的代码在哪个提交。实验分支和 master 往往不同，看训练输出目录 `config.json` 里记录的配置和对应分支。
- 写成一个能独立使用的包（如 `objev/`）：
  - 模型构建、`from_pretrained(<发布名或本地目录>)`（用 `snapshot_download` 拉 HF 子目录）、`save()`、面向用户的 `score()` 或 `predict()`；
  - `scripts/evaluate.py`（`run` 和 `summarize` 两个子命令）和 `scripts/train.py`（`--base` 新训或 `--init` 续训，torchrun 多卡）；
  - 提示词、读出位置、图像缩放、帧采样必须和训练时逐字一致，从原代码打印实际字符串核对，不凭记忆重写；
  - 内部绝对路径一律改成命令行参数，比如 `--root`，删掉内部工具链（如 RunLog）、断点续训等非必需部分；
  - 加 `pyproject.toml`（把 transformers、peft 版本固定为训练时的版本）、`LICENSE`、`demo.py`、`docs/DATA.md`。
- Quick Start 用一个能直接运行的真实例子，比如 COCO 官方图片 URL 加几个候选框，并且必须实际跑过。其他任务给出调用写法即可。
- 校验分两步：
  1. 冒烟：用发布包加发布文件，在几道不同类型的题上和论文存档的逐题概率比较。共享池没有空卡时可以先在 CPU 上跑，差异通常在 1e-3 量级。
  2. 全量：在 GPU 集群上重跑一个完整划分，比较准确率和逐题预测。
- 如果用户说"先开源，后面再对齐"，冒烟通过就可以推送，全量结果出来后再补报。

## 5. Hugging Face 权重

- 每个尺寸一个子目录：`<Project>-<size>/`，下面是 `lora/`、各附加模块的 `*.safetensors`，以及 `config.json`（记录底座 Hub id 和推理超参）。
- 原来的 `.pt` 转成 safetensors。把 `adapter_config.json` 里的 `base_model_name_or_path` 从本地路径改成 Hub id。
- 模型卡写许可、底座、用法（指向 GitHub Quick Start）和引用。
- 上传：`HfApi.create_repo(..., exist_ok=True)` 后接 `upload_folder`。完成后用 `dataset_info` 或 `model_info(files_metadata=True)` 逐文件核对大小，再去勾 README 清单。

## 6. Hugging Face 数据集

- 发布的划分要和论文的报告口径一致。例如论文的 dev 是过滤后的子集时，就发过滤后的子集，组数和题数要等于论文正文里写的数。
- 构建代码是否开源由用户决定；不开源时只发数据和说明。
- 清理字段：去掉内部状态，比如 `review_status`、`split`、生成统计；保留评测需要的字段和可追溯的来源 ID。
- 媒体路径统一改写成相对"媒体根目录"，卡片里画出目录树，并附各来源的官方下载地址。衍生媒体放在仓库的 `media/` 下。
- 校验：
  1. 用本地软链接搭一个媒体根，确认每条引用都存在，每个划分抽样解码；
  2. 用发布的 jsonl 加发布的评测脚本，对论文存档的预测重新打分，分数必须等于论文表格；
  3. 上传后逐文件核对大小。
- 卡片加 `viewer: false`，因为嵌套的 region 字典会让 HF 的数据预览出错。

## 7. 项目主页与汇总页

FudanCVL 站点就是本仓库（FudanCVL/robotics，GitHub Pages 部署），每个项目一个子目录 `<project>/`。

网页设计照 Objev 主页做：
- 技术栈：纯静态 HTML、CSS 和 JS，不用前端框架和构建工具。样式写在 `index.html` 里，交互逻辑放在 `static/<project>.js`，引用时带版本参数（`?v=<日期>`）避免缓存旧脚本。图片转成 webp，视频用 mp4 并配 jpg 封面。
- 视觉：复制 Objev 的 `:root` 颜色变量（米白纸色底、深色文字、紫色强调色 `--violet:#514579`）。字体用 Google Fonts 的 Outfit（标题和正文）、DM Mono（标签、数字说明、按钮里的小字）、Newsreader 斜体（引语和发表信息）。所有标题、标签、按钮文字都用首字母大写。
- 结构，从上到下：
  1. 导航栏：左边是 FudanCVL logo（`static/fudancvl.png`，同时用作网站图标），右边是"More Projects"下拉菜单，列出 robotics 的全部项目，当前页标"this page"，最后一项是"All projects →"。菜单只有文字，没有图片；鼠标悬停时展开，触屏设备点击展开，菜单和按钮之间要留一段悬停过渡区。
  2. 首屏：题目、作者一行（通讯作者带信封图标）、机构、3 到 4 个关键数字（大号数字配 DM Mono 小字说明），下面是按钮栏，依次是 Paper、Code、Hugging Face、数据集、BibTeX。
  3. 正文分几块：交互示例、方法、基准（有的话）、结果、引用。
- 交互示例只用论文存档里的真实预测，不手编数字：在研究仓库里写一个导出脚本，从存档预测里导出图片、候选轮廓和概率，存成 `static/examples.json`；页面上候选画在图上，并标出模型给出的概率。
- 方法部分用 SVG 和 CSS 动画演示流程，动画在滚动到可见时才开始（IntersectionObserver），总时长控制在几秒内。
- 页面只出现已经发布的链接，还没发布的写 "coming soon"，不放空链接。
- 站点首页 `index.html` 是项目卡片网格，风格简洁，字体和项目页一致：桌面一行三张卡片（`repeat(auto-fill,minmax(320px,1fr))`），窄屏自动变成两列和一列。每张卡片上面是循环播放的 16:9 动图，下面依次是标题、发表信息（未发表写 `Preprint <年>`，用 Newsreader 斜体），以及 DM Mono 大写的链接，链接贴卡片底部对齐。首页不列作者，作者只放在项目页和 README。按时间排序，新项目在前；不是 FudanCVL 站点上的旧项目，标题和动图直接链到它原来的主页。
- `README.md` 的项目列表用点列表：第一行项目名，第二行依次是 Code、Project、Paper、Data、BibTeX。
- 这个仓库里有其他会话未提交的改动，只 `git add` 自己改过的文件。推送后用 `gh run watch` 看 Pages 部署是否成功。

### 精致度标准

页面要做得精致：字体、形状、动画都按下面的规范，交付时不能有任何可见 bug。数值都取自 Objev 主页，新页面直接复用它的 `:root` 变量和这些规则，不另起一套。

**字体**
- 正文用 Outfit 300，行高 1.6，开启 `-webkit-font-smoothing:antialiased`。
- `h1` 用 Outfit 200，`clamp(76px,11vw,138px)`，行高 .88，字距 -.045em。
- `h2` 用 Outfit 300，`clamp(36px,4.6vw,54px)`，行高 1.02，字距 -.03em。
- 大标题越大，字重越细、字距越紧。
- 小标签、数字说明、按钮里的小字用 DM Mono，10–11.5px，大写，字距 .06–.12em。
- 发表信息和引语用 Newsreader 斜体。
- 字号只从现有档位里选（10.5、11、12.5、13、14、15、17、20、21px，加上两个 clamp 标题），不随手写新数。字重只用 200、300、400、500。
- 数字列和计数动画用 `font-variant-numeric:tabular-nums`，滚动计数时宽度不会跳动。
- 所有标题、标签、按钮都用首字母大写。中文和英文之间不混排字体。

**形状**
- 圆角只用四档：4px（小标签、代码块）、10–12px（卡片内的小块）、16px（大卡片、媒体框）、99px（胶囊按钮和计数徽章）。
- 分隔线统一 1px `var(--rule)`。
- 阴影带紫色调、负扩散，比如 `0 24px 50px -24px rgba(30,20,60,.35)`，整页不超过四种。不用纯黑阴影，也不用模糊边框。
- 图标用 24×24 viewBox 的线性 SVG，stroke 1.6、圆角端点，`currentColor` 着色，和文字同高对齐。不用位图图标，不用 emoji。
- 布局用 grid 或 flex 对齐到 `--w:1080px` 容器，左右留 24px 边距。卡片之间的间距在同一块里保持一致。

**动画**
- 缓动统一用 `--ease:cubic-bezier(.2,.7,.1,1)`。
- 入场是淡入加 12–20px 上移，0.6–0.9s。首屏元素依次错开 0.1s 左右。
- 列表的逐项错开要设上限，总时长不超过约 1.2s，候选多时不能越播越慢。
- 动画用 IntersectionObserver 在滚动到可见时才开始，只播一次。离开视口后循环动画要暂停。
- 只对 `transform` 和 `opacity` 做动画，不动 width、height、top 这类会引起重排的属性。
- 悬停反馈控制在 0.25–0.35s，颜色变成 `--violet`，下划线从左侧展开。
- 必须支持 `prefers-reduced-motion`：开启时关掉入场动画和循环动画，内容直接显示。

**无 bug 验收**（每次改完都要过一遍，截图检查，不凭代码推断）
- 在本地用 `python3 -m http.server` 起预览。
- 用 Playwright 分别截 1400、1024、768、390px 宽，每个区块单独截。交互示例要把每个任务标签都点一遍再截。
- 浏览器控制台不能有报错，所有资源请求不能返回 404。
- 逐项检查：
  - 标题、说明、按钮文字有没有意外换行；
  - 内容有没有溢出容器，页面在窄屏下有没有横向滚动条；
  - 连字符处断行，需要的地方用 `&#8209;` 非断行连字符；
  - 作者名中间断行，作者名用 nowrap；
  - 叠在图片上的 SVG 轮廓和图片是否对齐，窗口缩放后是否仍然对齐（用 ResizeObserver 跟随媒体尺寸）；
  - 下拉菜单在鼠标从按钮移到菜单的途中是否收起；
  - 动画结束时的状态是否正确，滚动回去再回来是否不会重播出错；
  - 计数数字的最终值是否等于论文里的数字。
- 按钮数量变了要同步改 `.links` 的网格列数，窄屏下最后落单的一项占满整行。
- 改了 JS 或 CSS 之后，要更新引用里的版本参数，并强制刷新确认线上加载的是新文件。推送后等 Pages 部署完成，再到线上地址按 1400px 和 390px 各截一次。

## 8. 汇报

逐项报告：发布了什么（链接、commit 号、文件数和大小核对）、校验数字分别和论文的哪个值相比、还没发布或还在跑的部分、需要用户决定的许可问题。
