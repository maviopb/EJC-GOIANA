import { auth, db } from "../js/firebase-config.js";

import {
    signInWithEmailAndPassword,
    signOut,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
    collection,
    addDoc,
    getDocs,
    updateDoc,
    deleteDoc,
    doc
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";


// =====================================
// ELEMENTOS DA PÁGINA
// =====================================

const $ = id => document.getElementById(id);

const telaLogin = $("tela-login");
const painel = $("painel");
const mensagem = $("mensagem");
const lista = $("lista-eventos");

let eventoEditando = null;
let eventosCarregados = [];

let imagemEvento = "";
let processandoImagem = false;
let salvando = false;
let versaoImagem = 0;


// =====================================
// DURAÇÃO DO EVENTO
// =====================================

function atualizarDuracao() {

    const periodo =
        $("tipo-duracao").value === "periodo";

    $("campo-data-final").hidden = !periodo;

    $("data-final").required = periodo;

    $("label-data").textContent = periodo
        ? "Data inicial *"
        : "Data *";

    $("data-final").min = $("data").value;

    if (!periodo) {
        $("data-final").value = "";
    }

}

$("tipo-duracao").addEventListener(
    "change",
    atualizarDuracao
);

$("data").addEventListener("change", () => {

    atualizarDuracao();

    if (
        $("data-final").value &&
        $("data-final").value < $("data").value
    ) {

        $("data-final").value = "";

    }

});

atualizarDuracao();


// =====================================
// FORMATAR DATAS
// =====================================

function formatarData(data) {

    return data
        ? data.split("-").reverse().join("/")
        : "";

}

function formatarPeriodo(evento) {

    const inicio = formatarData(evento.data);

    return evento.tipoDuracao === "periodo" &&
        evento.dataFinal

        ? `${inicio} até ${formatarData(evento.dataFinal)}`

        : inicio;

}


// =====================================
// MENSAGENS
// =====================================

function avisar(texto) {

    mensagem.textContent = texto;

}

function mostrarErro(erro) {

    console.error(erro);

    if (
        erro.code === "permission-denied" ||
        erro.code === "auth/invalid-credential"
    ) {

        avisar(
            "Acesso negado ou credenciais inválidas."
        );

    } else {

        avisar(
            "Não foi possível concluir a operação. Tente novamente."
        );

    }

}


// =====================================
// VALIDAR IMAGEM
// =====================================

function validarImagem(valor) {

    if (
        typeof valor !== "string" ||
        !valor.trim()
    ) {
        return "";
    }

    if (
        /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/
            .test(valor)
    ) {

        return valor.length <= 600000
            ? valor
            : "";

    }

    try {

        const base = new URL(
            "../",
            document.baseURI
        );

        const url = new URL(valor, base);

        if (url.protocol === "https:") {

            return url.href;

        }

        if (
            url.protocol === "http:" &&
            ["localhost", "127.0.0.1"]
                .includes(url.hostname)
        ) {

            return url.href;

        }

    } catch {

        return "";

    }

    return "";

}


// =====================================
// PRÉVIA DA IMAGEM
// =====================================

function mostrarImagem(valor) {

    const imagem = validarImagem(valor);

    if (imagem) {

        $("imagem-visualizacao").src = imagem;

        $("imagem-preview").hidden = false;

    } else {

        $("imagem-visualizacao")
            .removeAttribute("src");

        $("imagem-preview").hidden = true;

    }

}


// =====================================
// COMPACTAR IMAGEM
// =====================================

async function compactarImagem(arquivo) {

    if (![
        "image/jpeg",
        "image/png",
        "image/webp"
    ].includes(arquivo.type)) {

        throw new Error("Formato inválido.");

    }

    if (arquivo.size > 15 * 1024 * 1024) {

        throw new Error(
            "Selecione uma imagem de até 15 MB."
        );

    }

    const url = URL.createObjectURL(arquivo);

    try {

        const imagem = new Image();

        await new Promise((resolve, reject) => {

            imagem.onload = resolve;
            imagem.onerror = reject;
            imagem.src = url;

        });

        const limite = 1400;

        const escala = Math.min(
            1,
            limite / Math.max(
                imagem.width,
                imagem.height
            )
        );

        const canvas =
            document.createElement("canvas");

        canvas.width = Math.max(
            1,
            Math.round(imagem.width * escala)
        );

        canvas.height = Math.max(
            1,
            Math.round(imagem.height * escala)
        );

        const ctx = canvas.getContext("2d");

        ctx.fillStyle = "#ffffff";

        ctx.fillRect(
            0,
            0,
            canvas.width,
            canvas.height
        );

        ctx.drawImage(
            imagem,
            0,
            0,
            canvas.width,
            canvas.height
        );

        let qualidade = 0.85;

        let resultado = canvas.toDataURL(
            "image/jpeg",
            qualidade
        );

        while (
            resultado.length > 600000 &&
            qualidade > 0.25
        ) {

            qualidade -= 0.1;

            resultado = canvas.toDataURL(
                "image/jpeg",
                qualidade
            );

        }

        if (resultado.length > 600000) {

            throw new Error(
                "Imagem muito grande após a compactação."
            );

        }

        return resultado;

    } finally {

        URL.revokeObjectURL(url);

    }

}


// =====================================
// SELECIONAR IMAGEM
// =====================================

$("imagem-arquivo").addEventListener(
    "change",
    async event => {

        const arquivo = event.target.files[0];

        if (!arquivo) return;

        const versao = ++versaoImagem;

        processandoImagem = true;

        $("salvar").disabled = true;

        avisar("Preparando imagem...");

        try {

            const resultado =
                await compactarImagem(arquivo);

            if (versao !== versaoImagem) return;

            imagemEvento = resultado;

            $("imagem-link").value = "";

            mostrarImagem(imagemEvento);

            avisar("Imagem preparada com sucesso!");

        } catch (erro) {

            if (versao !== versaoImagem) return;

            console.error(erro);

            avisar(
                erro.message ||
                "Erro ao carregar imagem."
            );

        } finally {

            if (versao === versaoImagem) {

                processandoImagem = false;

                $("salvar").disabled = salvando;

            }

        }

    }
);


// =====================================
// IMAGEM POR LINK
// =====================================

$("imagem-link").addEventListener("input", () => {

    versaoImagem++;

    processandoImagem = false;

    $("salvar").disabled = salvando;

    imagemEvento = $("imagem-link").value.trim();

    $("imagem-arquivo").value = "";

    mostrarImagem(imagemEvento);

});


// =====================================
// REMOVER IMAGEM
// =====================================

function removerImagem() {

    versaoImagem++;

    processandoImagem = false;

    imagemEvento = "";

    $("imagem-arquivo").value = "";

    $("imagem-link").value = "";

    $("imagem-visualizacao")
        .removeAttribute("src");

    $("imagem-preview").hidden = true;

    $("salvar").disabled = salvando;

}

$("remover-imagem").addEventListener(
    "click",
    removerImagem
);


// =====================================
// LIMPAR FORMULÁRIO
// =====================================

function limparFormulario() {

    $("form-evento").reset();

    $("tipo-duracao").value = "unico";

    atualizarDuracao();

    $("publicado").checked = true;

    $("titulo-form").textContent =
        "Cadastrar evento";

    $("salvar").textContent =
        "Publicar evento";

    $("cancelar").hidden = true;

    eventoEditando = null;

    removerImagem();

}


// =====================================
// LOGIN
// =====================================

$("form-login").addEventListener(
    "submit",
    async event => {

        event.preventDefault();

        const botao =
            event.target.querySelector("button");

        botao.disabled = true;

        try {

            await signInWithEmailAndPassword(
                auth,
                $("email").value.trim(),
                $("senha").value
            );

            $("senha").value = "";

            avisar("");

        } catch (erro) {

            mostrarErro(erro);

        } finally {

            botao.disabled = false;

        }

    }
);


// =====================================
// SAIR
// =====================================

$("sair").addEventListener("click", async () => {

    try {

        await signOut(auth);

        avisar("");

    } catch (erro) {

        mostrarErro(erro);

    }

});


// =====================================
// AUTENTICAÇÃO
// =====================================

onAuthStateChanged(auth, async usuario => {

    telaLogin.hidden = Boolean(usuario);

    painel.hidden = !usuario;

    $("sair").hidden = !usuario;

    if (usuario) {

        await carregarEventos();

    } else {

        eventosCarregados = [];

        lista.replaceChildren();

        limparFormulario();

    }

});


// =====================================
// CARREGAR EVENTOS
// =====================================

async function carregarEventos() {

    lista.textContent = "Carregando eventos...";

    try {

        const resultado = await getDocs(
            collection(db, "eventos")
        );

        eventosCarregados = resultado.docs.map(
            documento => ({

                id: documento.id,

                ...documento.data()

            })
        );

        eventosCarregados.sort((a, b) =>

            (a.data || "").localeCompare(
                b.data || ""
            )

        );

        renderizarEventos();

    } catch (erro) {

        lista.textContent =
            "Não foi possível carregar os eventos.";

        mostrarErro(erro);

    }

}


// =====================================
// MOSTRAR EVENTOS
// =====================================

function renderizarEventos() {

    lista.replaceChildren();

    if (!eventosCarregados.length) {

        lista.textContent =
            "Nenhum evento cadastrado.";

        return;

    }

    eventosCarregados.forEach(evento => {

        const item =
            document.createElement("article");

        item.className = "evento-item";

        const estado =
            document.createElement("span");

        estado.className = "estado";

        estado.textContent = evento.publicado
            ? "PUBLICADO"
            : "RASCUNHO";

        const titulo =
            document.createElement("h3");

        titulo.textContent =
            evento.titulo || "Sem título";

        const detalhes =
            document.createElement("p");

        detalhes.textContent = [

            formatarPeriodo(evento),

            evento.hora,

            evento.local

        ].filter(Boolean).join(" • ");

        item.append(
            estado,
            titulo,
            detalhes
        );


        // MINIATURA NO PAINEL

        const urlImagem =
            validarImagem(evento.imagem);

        if (urlImagem) {

            const imagem =
                document.createElement("img");

            imagem.src = urlImagem;

            imagem.alt =
                `Divulgação de ${evento.titulo}`;

            imagem.loading = "lazy";

            imagem.style.width = "75px";

            imagem.style.height = "95px";

            imagem.style.objectFit = "cover";

            imagem.style.borderRadius = "10px";

            imagem.style.marginBottom = "12px";

            imagem.addEventListener("error", () => {

                imagem.remove();

            });

            item.appendChild(imagem);

        }


        // AÇÕES

        const acoes =
            document.createElement("div");

        acoes.className = "evento-acoes";


        // BOTÃO EDITAR

        const editar =
            document.createElement("button");

        editar.type = "button";

        editar.className = "botao-secundario";

        editar.textContent = "Editar";

        editar.addEventListener(
            "click",
            () => editarEvento(evento)
        );


        // BOTÃO EXCLUIR

        const excluir =
            document.createElement("button");

        excluir.type = "button";

        excluir.className = "botao-secundario";

        excluir.textContent = "Excluir";

        excluir.addEventListener(
            "click",
            () => excluirEvento(evento)
        );

        acoes.append(
            editar,
            excluir
        );

        item.appendChild(acoes);

        lista.appendChild(item);

    });

}


// =====================================
// SALVAR EVENTO
// =====================================

$("form-evento").addEventListener(
    "submit",
    async event => {

        event.preventDefault();

        if (processandoImagem || salvando) return;


        // VALIDAR PERÍODO

        if (
            $("tipo-duracao").value === "periodo" &&
            (
                !$("data-final").value ||
                $("data-final").value < $("data").value
            )
        ) {

            avisar(
                "Informe uma data final igual ou posterior à data inicial."
            );

            return;

        }


        // VALIDAR IMAGEM

        if (
            imagemEvento &&
            !validarImagem(imagemEvento)
        ) {

            avisar(
                "O endereço da imagem é inválido."
            );

            return;

        }

        const botao = $("salvar");

        salvando = true;

        botao.disabled = true;


        // DADOS DO EVENTO

        const dados = {

            titulo: $("titulo").value.trim(),

            data: $("data").value,

            tipoDuracao: $("tipo-duracao").value,

            dataFinal:
                $("tipo-duracao").value === "periodo"

                    ? $("data-final").value

                    : "",

            hora: $("hora").value,

            local: $("local").value.trim(),

            tipo: $("tipo").value,

            descricao: $("descricao").value.trim(),

            link: $("link").value.trim(),

            publicado: $("publicado").checked,

            imagem: validarImagem(imagemEvento)

        };


        // SALVAR NO FIREBASE

        try {

            if (eventoEditando) {

                await updateDoc(

                    doc(
                        db,
                        "eventos",
                        eventoEditando
                    ),

                    dados

                );

                avisar(
                    "Evento atualizado com sucesso!"
                );

            } else {

                await addDoc(

                    collection(db, "eventos"),

                    dados

                );

                avisar(
                    "Evento cadastrado com sucesso!"
                );

            }

            limparFormulario();

            await carregarEventos();

        } catch (erro) {

            mostrarErro(erro);

        } finally {

            salvando = false;

            botao.disabled = processandoImagem;

        }

    }
);


// =====================================
// EDITAR EVENTO
// =====================================

function editarEvento(evento) {

    if (salvando) return;

    removerImagem();

    eventoEditando = evento.id;

    $("titulo").value = evento.titulo || "";

    $("data").value = evento.data || "";


    // RECUPERAR PERÍODO

    $("tipo-duracao").value =
        evento.tipoDuracao === "periodo"

            ? "periodo"

            : "unico";

    $("data-final").value =
        evento.dataFinal || "";

    atualizarDuracao();


    // DEMAIS INFORMAÇÕES

    $("hora").value = evento.hora || "";

    $("local").value = evento.local || "";

    $("tipo").value =
        evento.tipo || "ENCONTRO";

    $("descricao").value =
        evento.descricao || "";

    $("link").value = evento.link || "";

    $("publicado").checked =
        evento.publicado === true;


    // RECUPERAR IMAGEM

    imagemEvento = evento.imagem || "";

    if (!imagemEvento.startsWith("data:")) {

        $("imagem-link").value = imagemEvento;

    }

    mostrarImagem(imagemEvento);


    // ATUALIZAR FORMULÁRIO

    $("titulo-form").textContent =
        "Editar evento";

    $("salvar").textContent =
        "Salvar alterações";

    $("cancelar").hidden = false;

    $("form-evento").scrollIntoView({

        behavior: "smooth",

        block: "start"

    });

}


// =====================================
// CANCELAR EDIÇÃO
// =====================================

$("cancelar").addEventListener("click", () => {

    if (!salvando) {

        limparFormulario();

    }

});


// =====================================
// EXCLUIR EVENTO
// =====================================

async function excluirEvento(evento) {

    if (salvando) return;

    const confirmou = confirm(

        `Deseja realmente excluir "${evento.titulo}"?`

    );

    if (!confirmou) return;

    try {

        await deleteDoc(

            doc(db, "eventos", evento.id)

        );

        if (eventoEditando === evento.id) {

            limparFormulario();

        }

        avisar(
            "Evento excluído com sucesso!"
        );

        await carregarEventos();

    } catch (erro) {

        mostrarErro(erro);

    }

}