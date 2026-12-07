import { Coordinates } from "../value-objects/Coordinates";

export const DIVINO_SABOR_STORE = {
  name: "Divino Sabor — Lanchonete & Pizzaria",
  shortName: "Divino Sabor",
  addressRaw: "Rua Noruega, 310 - Jardim Andere, Varginha - MG",
  city: "Varginha",
  state: "MG",
  country: "Brasil",
  // Coordenadas base da Rua Noruega, 310 - Jardim Andere, Varginha - MG
  coordinates: Coordinates.create(-21.5516, -45.4308),
} as const;
