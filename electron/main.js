const { app, BrowserWindow, Menu, dialog } = require("electron");
const { spawn, execFile } = require("child_process");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const PORTA = 4173;
const URL_LOCAL = `http://127.0.0.1:${PORTA}`;
const raizProjeto = path.join(__dirname, "..");

const NOME_APP = "Aleth Meta Controll";
const NOME_EXE = "Aleth Meta Controll.exe";
const PASTA_DADOS = "Aleth MetaControll";
const PASTA_DADOS_ANTIGA = "Aleth MetaControl";
const NOME_BANCO = "aleth-metas.db";
const NOME_BANCO_CIFRADO = "aleth-metas.db.aes";
const SALTO_FIXO = "AlethMetaControll::MattosTech::v1::chave-do-banco";

let servidor = null;
let janela = null;
let chaveBanco = null;

function obterIdentidadeMaquina() {
  return new Promise((resolve) => {
    if (process.platform === "win32") {
      execFile("wmic", ["csproduct", "get", "UUID"], (erro, saida) => {
        if (!erro && saida) {
          const linhas = String(saida)
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter((l) => l && l.toUpperCase() !== "UUID");
          if (linhas.length) return resolve(linhas[0]);
        }
        resolve(`win-${require("os").hostname()}`);
      });
      return;
    }
    const caminhoMachineId = "/etc/machine-id";
    try {
      if (fs.existsSync(caminhoMachineId)) {
        const id = fs.readFileSync(caminhoMachineId, "utf8").trim();
        if (id) return resolve(id);
      }
    } catch {
      /* usa fallback */
    }
    resolve(`unix-${require("os").hostname()}`);
  });
}

async function prepararChave() {
  const identidade = await obterIdentidadeMaquina();
  chaveBanco = crypto.scryptSync(`aleth:${identidade}`, SALTO_FIXO, 32).toString("hex");
}

function criptografarArquivoSync(caminhoClaro, caminhoCifrado) {
  const iv = crypto.randomBytes(12);
  const cifra = crypto.createCipheriv("aes-256-gcm", Buffer.from(chaveBanco, "hex"), iv);
  const dados = Buffer.concat([cifra.update(fs.readFileSync(caminhoClaro)), cifra.final()]);
  const tag = cifra.getAuthTag();
  fs.writeFileSync(caminhoCifrado, Buffer.concat([Buffer.from("ALETH1", "latin1"), iv, tag, dados]));
}

function descriptografarArquivoSync(caminhoCifrado, caminhoClaro) {
  const conteudo = fs.readFileSync(caminhoCifrado);
  const corpo = conteudo.subarray(6);
  const iv = corpo.subarray(0, 12);
  const tag = corpo.subarray(12, 28);
  const dados = corpo.subarray(28);
  const decifra = crypto.createDecipheriv("aes-256-gcm", Buffer.from(chaveBanco, "hex"), iv);
  decifra.setAuthTag(tag);
  fs.writeFileSync(caminhoClaro, Buffer.concat([decifra.update(dados), decifra.final()]));
}

function selarBanco() {
  if (!chaveBanco) return;
  try {
    const claro = path.join(app.getPath("userData"), NOME_BANCO);
    if (fs.existsSync(claro)) {
      criptografarArquivoSync(claro, path.join(app.getPath("userData"), NOME_BANCO_CIFRADO));
    }
  } catch {
    /* melhor esforço ao encerrar */
  }
}

function executarNode(scriptRelativo, args, aoSair, envExtra) {
  const env = {
    ...process.env,
    NODE_ENV: "production",
    ELECTRON_RUN_AS_NODE: "1",
    ...envExtra,
  };
  const script = path.join(raizProjeto, "node_modules", scriptRelativo);
  const processo = spawn(process.execPath, [script, ...args], {
    cwd: raizProjeto,
    env,
    stdio: "ignore",
    windowsHide: true,
  });
  if (aoSair) processo.on("exit", aoSair);
  return processo;
}

async function aguardarServidor(tentativas = 90) {
  for (let i = 0; i < tentativas; i++) {
    try {
      const resposta = await fetch(`${URL_LOCAL}/login`);
      if (resposta.ok) return true;
    } catch {
      // servidor ainda não subiu
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  return false;
}

function criarJanela() {
  janela = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 900,
    minHeight: 600,
    title: NOME_APP,
    icon: path.join(__dirname, "icon.ico"),
    backgroundColor: "#1e1b4b",
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  Menu.setApplicationMenu(null);
  janela.setTitle(NOME_APP);
  janela.webContents.on("page-title-updated", (e) => e.preventDefault());
  janela.loadURL(URL_LOCAL);

  janela.on("closed", () => {
    janela = null;
  });
}

function prepararBanco(pastaDados) {
  const claro = path.join(pastaDados, NOME_BANCO);
  const cifrado = path.join(pastaDados, NOME_BANCO_CIFRADO);

  if (fs.existsSync(claro)) return claro;

  if (fs.existsSync(cifrado)) {
    try {
      descriptografarArquivoSync(cifrado, claro);
      return claro;
    } catch {
      // sem a chave correta: segue com o modelo
    }
  }

  const modelo = path.join(raizProjeto, "prisma", "dev.db");
  fs.mkdirSync(pastaDados, { recursive: true });
  fs.copyFileSync(modelo, claro);
  return claro;
}

async function iniciar() {
  await prepararChave();

  let envBanco;

  if (app.isPackaged) {
    const appData = app.getPath("appData");
    const pastaNova = path.join(appData, PASTA_DADOS);
    const pastaAntiga = path.join(appData, PASTA_DADOS_ANTIGA);

    try {
      if (!fs.existsSync(pastaNova) && fs.existsSync(pastaAntiga)) {
        fs.cpSync(pastaAntiga, pastaNova, { recursive: true });
      } else if (fs.existsSync(pastaAntiga)) {
        for (const item of fs.readdirSync(pastaAntiga)) {
          const origem = path.join(pastaAntiga, item);
          const destino = path.join(pastaNova, item);
          if (!fs.existsSync(destino)) fs.copyFileSync(origem, destino);
        }
      }
    } catch {
      /* migração de pasta: segue com o que houver */
    }

    app.setPath("userData", pastaNova);
    const caminhoBanco = prepararBanco(pastaNova);

    envBanco = {
      DATABASE_URL: `file:${caminhoBanco.replace(/\\/g, "/")}`,
      ALETH_CHAVE: chaveBanco,
    };
  } else {
    const caminhoBanco = path.join(raizProjeto, "prisma", "dev.db");
    if (!fs.existsSync(caminhoBanco)) {
      await new Promise((resolve) => {
        executarNode("prisma/build/index.js", ["db", "push", "--skip-generate"], resolve);
      });
    }
  }

  servidor = executarNode("next/dist/bin/next", ["start", "-p", String(PORTA), "-H", "127.0.0.1"], null, {
    ...envBanco,
    ALETH_EXE: app.isPackaged ? process.execPath : "",
  });

  const selador = setInterval(selarBanco, 5 * 60 * 1000);

  const ok = await aguardarServidor();
  if (!ok) {
    dialog.showErrorBox(
      NOME_APP,
      `Não foi possível iniciar o sistema localmente na porta ${PORTA}.\n\nVerifique se outra instância já não está aberta e tente novamente.`
    );
    app.quit();
    return;
  }
  criarJanela();
  app.on("before-quit", () => clearInterval(selador));
}

const travouInstanciaUnica = app.requestSingleInstanceLock();
if (!travouInstanciaUnica) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (janela) {
      if (janela.isMinimized()) janela.restore();
      janela.focus();
    }
  });

  app.whenReady().then(iniciar);

  app.on("window-all-closed", () => {
    selarBanco();
    if (servidor) servidor.kill();
    app.quit();
  });

  app.on("before-quit", () => {
    selarBanco();
    if (servidor) servidor.kill();
  });
}
