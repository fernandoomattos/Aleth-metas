const { app, BrowserWindow, Menu, dialog } = require("electron");
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");

const PORTA = 4173;
const URL_LOCAL = `http://127.0.0.1:${PORTA}`;
const raizProjeto = path.join(__dirname, "..");

let servidor = null;
let janela = null;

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
      const resposta = await fetch(`${URL_LOCAL}/api/metas`);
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
    title: "Aleth Metas",
    icon: path.join(__dirname, "icon.ico"),
    backgroundColor: "#1e1b4b",
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  Menu.setApplicationMenu(null);
  janela.setTitle("Aleth Metas");
  janela.webContents.on("page-title-updated", (e) => e.preventDefault());
  janela.loadURL(URL_LOCAL);

  janela.on("closed", () => {
    janela = null;
  });
}

async function iniciar() {
  let envBanco;

  if (app.isPackaged) {
    const pastaDados = app.getPath("userData");
    const caminhoBanco = path.join(pastaDados, "aleth-metas.db");
    if (!fs.existsSync(caminhoBanco)) {
      const modelo = path.join(raizProjeto, "prisma", "dev.db");
      fs.mkdirSync(pastaDados, { recursive: true });
      fs.copyFileSync(modelo, caminhoBanco);
    }
    envBanco = { DATABASE_URL: `file:${caminhoBanco.replace(/\\/g, "/")}` };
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

  const ok = await aguardarServidor();
  if (!ok) {
    dialog.showErrorBox(
      "Aleth Metas",
      `Não foi possível iniciar o sistema localmente na porta ${PORTA}.\n\nVerifique se outra instância já não está aberta e tente novamente.`
    );
    app.quit();
    return;
  }
  criarJanela();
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
    if (servidor) servidor.kill();
    app.quit();
  });

  app.on("before-quit", () => {
    if (servidor) servidor.kill();
  });
}
