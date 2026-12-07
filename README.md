# 月陨棋局 · Moonfall Tactics

[在线游玩](https://iso9001liu-sketch.github.io/moonfall-tactics/)

你与七名电脑玩家同桌竞技，招募棋子、搭配羁绊，成为最后存活的玩家。每名玩家从 100 点生命开始，人口最高 8 级。

棋池含 24 枚棋子，1 至 4 费分别有 6、8、6、4 枚。共有 6 个种族和 6 个职业。迅刃在 2、3、5 枚时分别获得 15%、30%、50% 普攻暴击率，暴击造成 1.5 倍伤害。

游戏内的「棋子与羁绊图鉴」按费用列出全体棋子，并介绍技能和每档羁绊。技能包括挑衅、换位、地形伤害、能量支援、持续治疗和挡下致命伤害。

本地运行时，在仓库根目录执行 `python3 -m http.server 8000`，然后打开 `http://localhost:8000`。游戏使用原生 HTML、CSS 和 JavaScript，无需构建或安装依赖。

玩法结构参考了 [Relic Arena](https://github.com/pinehill99/relic-arena)。
