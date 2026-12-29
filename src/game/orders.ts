export type Range = [number, number];
type Order = {
  blocks: number;
  name: string;
  goal: string;
  ranges: Range[];
  weights: number[];
  min: number;
};
export const orders: Order[] = [
  {
    blocks: 3,
    name: "Первая смена",
    goal: "Соберите ровный слой из «Янтаря» и проверьте поток.",
    ranges: [
      [0.45, 0.72],
      [0.4, 0.8],
      [0.5, 1],
    ],
    weights: [0.4, 0.35, 0.25],
    min: 0.31,
  },
  {
    blocks: 3,
    name: "Свободный ход",
    goal: "Сохраните высокий поток. Найдите плотный участок.",
    ranges: [
      [0.38, 0.62],
      [0.62, 0.88],
      [0.5, 1],
    ],
    weights: [0.2, 0.55, 0.25],
    min: 0.29,
  },
  {
    blocks: 3,
    name: "Без перекоса",
    goal: "Добейтесь одинакового отклика во всех секторах.",
    ranges: [
      [0.46, 0.68],
      [0.4, 0.75],
      [0.78, 1],
    ],
    weights: [0.2, 0.25, 0.55],
    min: 0.32,
  },
  {
    blocks: 3,
    name: "Свободный стол",
    goal: "Смешивайте волокна и сравнивайте два последних испытания.",
    ranges: [],
    weights: [],
    min: 0,
  },
];
export const names = ["Заполнение", "Поток", "Равномерность"];
export const mixes = ["Янтарь", "Вереск"];
export const profiles = ["Открытая", "С выступом"];
