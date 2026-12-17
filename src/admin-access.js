import { supabase } from "./supabase.js";
import { mountLanguageSelector } from "./i18n.js";

mountLanguageSelector(document.getElementById("admin-language"));

const $ = (id) => document.getElementById(id);
const siteUrl = window.location.origin;
let recoveryMode = false;

function notice(message, type = "") {
  $("notice").textContent = message;
  $("notice").className = "status " + type;
}
function show(section) {
  for (const id of ["login-card", "recovery-card", "new-password-card", "admin-card"]) {
    $(id).classList.toggle("hidden", id !== section);
  }
}
function friendlyError(error) {
  const message = error?.message || "Ocurrió un error inesperado.";
  if (/invalid.*login|invalid credentials/i.test(message)) return "Correo o contraseña incorrectos.";
  if (/expired|invalid.*token|token.*invalid/i.test(message)) return "El enlace de recuperación venció o ya fue utilizado. Solicita uno nuevo.";
  return message;
}

if (!supabase) {
  notice("Supabase no está configurado. No es posible iniciar sesión.", "error");
  $("login-button").disabled = true;
}

$("login-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!supabase) return;
  $("login-button").disabled = true;
  try {
    const { error } = await supabase.auth.signInWithPassword({
      email: $("email").value.trim(),
      password: $("password").value
    });
    if (error) throw error;
    recoveryMode = false;
    show("admin-card");
    notice("Sesión iniciada. El servidor verificará los permisos administrativos al ejecutar una acción.", "ok");
  } catch (error) {
    notice(friendlyError(error), "error");
  } finally {
    $("login-button").disabled = false;
  }
});

$("forgot-button").addEventListener("click", () => {
  $("recovery-email").value = $("email").value.trim();
  show("recovery-card");
  notice("Escribe el correo de la cuenta administradora.");
});
$("back-login").addEventListener("click", () => {
  show("login-card");
  notice("Ingresa con tu correo y contraseña.");
});

$("recovery-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!supabase) return;
  $("recovery-button").disabled = true;
  try {
    const { error } = await supabase.auth.resetPasswordForEmail($("recovery-email").value.trim(), {
      redirectTo: siteUrl + "/admin.html"
    });
    if (error) throw error;
    notice("Si el correo corresponde a una cuenta registrada, recibirás un enlace. Ábrelo en este mismo navegador para establecer la contraseña.", "ok");
  } catch (error) {
    notice(friendlyError(error), "error");
  } finally {
    $("recovery-button").disabled = false;
  }
});

$("new-password-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const password = $("new-password").value;
  if (password.length < 8) {
    notice("La contraseña debe tener al menos 8 caracteres.", "error");
    return;
  }
  if (password !== $("confirm-password").value) {
    notice("Las contraseñas no coinciden.", "error");
    return;
  }
  $("save-password-button").disabled = true;
  try {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
    recoveryMode = false;
    $("new-password-form").reset();
    show("admin-card");
    notice("Contraseña actualizada correctamente. Ya puedes entrar con la nueva contraseña.", "ok");
  } catch (error) {
    notice(friendlyError(error), "error");
  } finally {
    $("save-password-button").disabled = false;
  }
});

$("deploy-button").addEventListener("click", async () => {
  if (!supabase) return;
  const confirmed = window.confirm(
    "ATENCIÓN: esto desplegará el contrato CAUSA en ME Hub Mainnet y enviará una transacción real que consume MEC. ¿Confirmas que deseas continuar?"
  );
  if (!confirmed) return;
  $("deploy-button").disabled = true;
  notice("Comprobando permisos, red, saldo y estimación de gas…");
  try {
    const { data, error } = await supabase.functions.invoke("causa-deploy-registry", { body: {} });
    if (error) throw error;
    if (data?.error) throw new Error(data.error);
    if (!data?.deployed || !data?.registryAddress) throw new Error("El servidor no confirmó el despliegue del contrato.");
    const tx = data.deploymentTx
      ? "\nTransacción: https://explorer.mec.me/en-US/transactions/" + data.deploymentTx
      : "";
    notice(
      (data.alreadyDeployed ? "El contrato ya estaba desplegado." : "Contrato desplegado correctamente.") +
      "\nDirección: " + data.registryAddress + "\nRed: ME Hub Mainnet (chain ID " + data.chainId + ")" + tx,
      "ok"
    );
  } catch (error) {
    notice(friendlyError(error), "error");
  } finally {
    $("deploy-button").disabled = false;
  }
});

$("logout-button").addEventListener("click", async () => {
  await supabase?.auth.signOut();
  recoveryMode = false;
  show("login-card");
  notice("Sesión cerrada.");
});

if (supabase) {
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY") {
      recoveryMode = true;
      show("new-password-card");
      notice("Enlace de recuperación validado. Establece tu nueva contraseña.", "ok");
      return;
    }
    if (event === "SIGNED_OUT") {
      show("login-card");
      return;
    }
    if (event === "SIGNED_IN" && !recoveryMode) {
      show("admin-card");
      notice("Sesión iniciada. El servidor comprobará tus permisos administrativos.", "ok");
    }
  });

  supabase.auth.getSession().then(({ data, error }) => {
    if (error) {
      notice(friendlyError(error), "error");
      show("login-card");
      return;
    }
    if (window.location.hash.includes("error=")) {
      notice("El enlace de recuperación no es válido o venció. Solicita uno nuevo desde «Olvidé mi contraseña».", "error");
      show("login-card");
      return;
    }
    if (data?.session && !recoveryMode) {
      show("admin-card");
      notice("Sesión activa. El servidor comprobará tus permisos administrativos.", "ok");
    } else if (!recoveryMode) {
      show("login-card");
      notice("Inicia sesión con la cuenta administradora de CAUSA.");
    }
  });
}
