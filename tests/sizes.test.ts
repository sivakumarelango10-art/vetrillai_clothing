import { describe, expect, it } from "vitest";
import { sortSizes } from "@/cms/catalog";
import { productSchema } from "@/cms/schema";
import { cleanStock, parseSizes, stockPerSize, withOptions } from "@/cms/sizes";

const product = (over: object = {}) => productSchema.parse({ id: "p", slug: "p", name: "Test", category: "kurtis", price: 100, sizes: ["S", "M", "L"], colors: [{ name: "Red", hex: "#ff0000" }], ...over });
const numbers = (list: { size: string; color: string; stock: number }[]) => list.map((v) => `${v.size}/${v.color}:${v.stock}`);

describe("stock box", () => {
  it("never gives a number below 0 or a broken one", () => {
    expect(["-5", "-", "0", "007", "12abc", "3.9", "", "999999999"].map(cleanStock)).toEqual(["0", "0", "0", "7", "12", "3", "", "100000"]);
  });
  it("the schema refuses negative stock too", () => {
    expect(() => product({ stock: -1 })).toThrow();
    expect(() => product({ variants: [{ id: "a", size: "S", color: "Red", stock: -1 }] })).toThrow();
  });
});

describe("sizes", () => {
  it("reads several sizes and names what can't be one", () => {
    expect(parseSizes(" s, m ,32,free  size, S,")).toEqual({ sizes: ["S", "M", "32", "FREE SIZE"], wrong: [] });
    expect(parseSizes("M, <b>, much too long a size").wrong).toHaveLength(2);
  });
  it("sorts letters, then numbers, then the rest", () => {
    expect(sortSizes(["FREE SIZE", "34", "XL", "8", "S", "3XL", "S", "XS"])).toEqual(["XS", "S", "XL", "3XL", "8", "34", "FREE SIZE"]);
  });
});

describe("stock per size", () => {
  it("divides a shared number without losing a piece", () => {
    const v = stockPerSize(product(), 8);
    expect(numbers(v)).toEqual(["S/Red:3", "M/Red:3", "L/Red:2"]);
    expect(new Set(v.map((x) => x.id)).size).toBe(3);
    expect(numbers(stockPerSize(product(), -4))).toEqual(["S/Red:0", "M/Red:0", "L/Red:0"]);
    expect(stockPerSize(product({ sizes: [] }), 5)).toEqual([]);
  });
  it("a new size starts at 0 and the others keep their stock and id", () => {
    const p = product({ variants: [{ id: "a", size: "S", color: "Red", sku: "K-S", stock: 4 }, { id: "b", size: "M", color: "Red", stock: 1 }], sizes: ["S", "M"] });
    const next = withOptions(p, { sizes: ["S", "M", "32"] }, 0);
    expect(next.sizes).toEqual(["S", "M", "32"]);
    expect(numbers(next.variants)).toEqual(["S/Red:4", "M/Red:1", "32/Red:0"]);
    expect(next.variants[0]).toMatchObject({ id: "a", sku: "K-S" });
    expect(numbers(withOptions(p, { sizes: ["M"] }, 0).variants)).toEqual(["M/Red:1"]);
  });
  it("the first colour takes over the stock, and the last one gives it back", () => {
    const plain = product({ colors: [], sizes: ["S"], variants: [{ id: "a", size: "S", color: "", stock: 4 }] });
    const red = withOptions(plain, { colors: [{ name: "Red", hex: "#ff0000" }] }, 0);
    expect(numbers(red.variants)).toEqual(["S/Red:4"]);
    const two = withOptions(red, { colors: [...red.colors, { name: "Blue", hex: "#0000ff" }] }, 0);
    expect(numbers(two.variants)).toEqual(["S/Red:4", "S/Blue:0"]);
    expect(numbers(withOptions(two, { colors: [] }, 0).variants)).toEqual(["S/:4"]);
  });
});
