import { prisma } from "@/lib/db";

let feito: Promise<void> | null = null;

const COMANDOS = [
  `CREATE TABLE IF NOT EXISTS "LogSuporte" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "dataHora" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "usuario" TEXT NOT NULL,
    "comandoSql" TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS "ClienteObs" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "cliente" TEXT NOT NULL,
    "observacoes" TEXT NOT NULL DEFAULT '',
    "atualizadoEm" DATETIME NOT NULL,
    CONSTRAINT "ClienteObs_cliente_key" UNIQUE ("cliente")
  )`,
  `CREATE TABLE IF NOT EXISTS "Config" (
    "chave" TEXT NOT NULL PRIMARY KEY,
    "valor" TEXT NOT NULL
  )`,
];

export function garantirTabelas(): Promise<void> {
  if (!feito) {
    feito = (async () => {
      for (const comando of COMANDOS) {
        await prisma.$executeRawUnsafe(comando).catch(() => null);
      }
    })().catch(() => {
      feito = null;
    }) as Promise<void>;
  }
  return feito;
}
