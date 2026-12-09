import { db } from "./firebase-config.js";

import {
    collection,
    query,
    where,
    onSnapshot
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";


// =========================================
// ELEMENTOS DA AGENDA
// =========================================

const lista = document.getElementById("agenda-lista");
const tituloMes = document.getElementById("agenda-mes-titulo");
const anterior = document.getElementById("agenda-anterior");
const proximo = document.getElementById("agenda-proximo");


// =========================================
// MODAL DE IMAGENS
// =========================================

const modal = document.getElementById("agenda-modal");

const modalImagem = document.getElementById(
    "agenda-modal-imagem"
);

const modalTitulo = document.getElementById(
    "agenda-modal-titulo"
);

const modalFechar = document.getElementById(
    "agenda-modal-fechar"
);

let ultimoBotao = null;


// ABRIR IMAGEM

function abrirImagem(url, titulo, botao) {

    if (!modal || !modalImagem || !modalTitulo) return;
    if (modal.open) return;

    ultimoBotao = botao;

    modalImagem.src = url;
    modalImagem.alt = `Arte de divulgação: ${titulo}`;

    modalTitulo.textContent = titulo;

    modal.showModal();

    document.body.classList.add(
        "agenda-modal-aberto"
    );
}


// FECHAR IMAGEM

function fecharImagem() {

    if (modal && modal.open) {
        modal.close();
    }

}

modalFechar?.addEventListener(
    "click",
    fecharImagem
);


// FECHAR AO CLICAR FORA

modal?.addEventListener("click", evento => {

    if (evento.target === modal) {
        fecharImagem();
    }

});


// RESTAURA A PÁGINA AO FECHAR

modal?.addEventListener("close", () => {

    document.body.classList.remove(
        "agenda-modal-aberto"
    );

    modalImagem?.removeAttribute("src");

    ultimoBotao?.focus();

});


// =========================================
// VALIDAR ENDEREÇO DA IMAGEM
// =========================================

function validarImagem(valor) {

    if (
        typeof valor !== "string" ||
        !valor.trim()
    ) {
        return null;
    }

    // IMAGENS ENVIADAS PELO ADM

    if (
        /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/
            .test(valor)
    ) {
        return valor.length <= 600000
            ? valor
            : null;
    }

    // IMAGENS POR LINK OU PASTA LOCAL

    try {

        const url = new URL(
            valor,
            document.baseURI
        );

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

        console.warn(
            "Imagem de evento inválida."
        );

    }

    return null;

}


// =========================================
// FUNCIONAMENTO DA AGENDA
// =========================================

if (lista && tituloMes && anterior && proximo) {

    const hoje = new Date();

    let mes = hoje.getMonth();
    let ano = hoje.getFullYear();
    let eventos = [];

    const meses = [
        "Janeiro", "Fevereiro", "Março", "Abril",
        "Maio", "Junho", "Julho", "Agosto",
        "Setembro", "Outubro", "Novembro", "Dezembro"
    ];

    const mesesCurtos = [
        "JAN", "FEV", "MAR", "ABR", "MAI", "JUN",
        "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"
    ];


    // CRIAR ELEMENTOS

    function elemento(tag, classe, conteudo) {

        const el = document.createElement(tag);

        if (classe) {
            el.className = classe;
        }

        if (conteudo !== undefined) {
            el.textContent = conteudo;
        }

        return el;

    }


    // ÍCONES SVG

    const icones = {

        ampliar: `
            <svg viewBox="0 0 24 24"
                 fill="none"
                 stroke="currentColor"
                 stroke-width="1.8"
                 stroke-linecap="round"
                 stroke-linejoin="round"
                 aria-hidden="true">

                <path d="M8 3H3V8
                         M16 3H21V8
                         M21 16V21H16
                         M8 21H3V16"/>

            </svg>
        `,

        seta: `
            <svg viewBox="0 0 24 24"
                 fill="none"
                 stroke="currentColor"
                 stroke-width="1.8"
                 stroke-linecap="round"
                 aria-hidden="true">

                <path d="M7 17L17 7M7 7H17V17"/>

            </svg>
        `,

        relogio: `
            <svg viewBox="0 0 24 24"
                 width="14" height="14"
                 fill="none"
                 stroke="currentColor"
                 stroke-width="1.6"
                 style="vertical-align: -2px"
                 aria-hidden="true">

                <circle cx="12" cy="12" r="9"/>
                <path d="M12 7V12L15 14"/>

            </svg>
        `,

        local: `
            <svg viewBox="0 0 24 24"
                 width="14" height="14"
                 fill="none"
                 stroke="currentColor"
                 stroke-width="1.6"
                 style="vertical-align: -2px"
                 aria-hidden="true">

                <path d="M20 10C20 16 12 22 12 22
                         S4 16 4 10A8 8 0 1 1 20 10Z"/>

                <circle cx="12" cy="10" r="2.5"/>

            </svg>
        `

    };


    // =====================================
    // RENDERIZAR EVENTOS
    // =====================================

    function renderizar() {

        tituloMes.textContent = `${meses[mes]} ${ano}`;

        lista.replaceChildren();

        const eventosMes = eventos
            .filter(e => {

                if (typeof e.data !== "string") {
                    return false;
                }

                const partes = e.data
                    .split("-")
                    .map(Number);

                return partes.length === 3 &&
                    partes[0] === ano &&
                    partes[1] === mes + 1;

            })

            .sort((a, b) =>

                `${a.data} ${a.hora || ""}`.localeCompare(
                    `${b.data} ${b.hora || ""}`
                )

            );


        // MÊS SEM EVENTOS

        if (!eventosMes.length) {

            const vazio = elemento(
                "div", "agenda-vazia"
            );

            vazio.append(

                elemento("span", "", "✦"),

                elemento(
                    "h4",
                    "",
                    "Nenhum evento neste mês."
                ),

                elemento(
                    "p",
                    "",
                    "Em breve, novos encontros."
                )

            );

            lista.appendChild(vazio);

            return;

        }


        // CRIA CADA EVENTO

        eventosMes.forEach(e => {

            const card = elemento(
                "article", "agenda-evento"
            );

            const data = elemento(
                "div", "agenda-data"
            );

            const partes = e.data
                .split("-")
                .map(Number);

            const nomeEvento = e.titulo || "Evento";


            // DATA

            data.append(

                elemento(
                    "strong",
                    "",
                    String(partes[2]).padStart(2, "0")
                ),

                elemento(
                    "span",
                    "",
                    mesesCurtos[partes[1] - 1]
                )

            );


            // INFORMAÇÕES

            const conteudo = elemento(
                "div",
                "agenda-evento-conteudo"
            );

            conteudo.append(

                elemento(
                    "span",
                    "agenda-tipo",
                    e.tipo || "EVENTO"
                ),

                elemento(
                    "h4",
                    "",
                    nomeEvento
                )

            );


            // HORÁRIO E LOCAL

            const detalhes = elemento("p", "");

            if (e.hora) {

                const hora = elemento("span", "");

                hora.innerHTML = icones.relogio;

                hora.append(
                    document.createTextNode(` ${e.hora}`)
                );

                detalhes.appendChild(hora);

            }

            if (e.hora && e.local) {

                detalhes.append(
                    document.createTextNode(" • ")
                );

            }

            if (e.local) {

                const local = elemento("span", "");

                local.innerHTML = icones.local;

                local.append(
                    document.createTextNode(` ${e.local}`)
                );

                detalhes.appendChild(local);

            }

            if (e.hora || e.local) {

                conteudo.appendChild(detalhes);

            }


            // DESCRIÇÃO

            if (e.descricao) {

                conteudo.appendChild(

                    elemento(
                        "p",
                        "agenda-descricao",
                        e.descricao
                    )

                );

            }


            // LINK DE LOCALIZAÇÃO

            if (e.link) {

                try {

                    const url = new URL(e.link);

                    if (
                        ["https:", "http:"]
                            .includes(url.protocol)
                    ) {

                        const link = elemento(
                            "a",
                            "agenda-link",
                            "Ver localização ↗"
                        );

                        link.href = url.href;
                        link.target = "_blank";
                        link.rel = "noopener noreferrer";

                        conteudo.appendChild(link);

                    }

                } catch {

                    console.warn(
                        "Link de evento inválido."
                    );

                }

            }


            card.append(data, conteudo);


            // =================================
            // IMAGEM DO EVENTO
            // =================================

            const imagemUrl = validarImagem(e.imagem);

            if (imagemUrl) {

                // MINIATURA LATERAL

                const miniatura = elemento(
                    "button",
                    "agenda-miniatura"
                );

                miniatura.type = "button";

                miniatura.setAttribute(
                    "aria-label",
                    `Ampliar divulgação: ${nomeEvento}`
                );


                // IMAGEM

                const imagem = elemento("img", "");

                imagem.src = imagemUrl;

                imagem.alt =
                    `Divulgação de ${nomeEvento}`;

                imagem.loading = "lazy";
                imagem.decoding = "async";


                // ÍCONE DE AMPLIAR

                const ampliar = elemento(
                    "span",
                    "agenda-miniatura-icone"
                );

                ampliar.innerHTML = icones.ampliar;

                miniatura.append(
                    imagem,
                    ampliar
                );


                // BOTÃO VER DIVULGAÇÃO

                const verArte = elemento(
                    "button",
                    "agenda-ver-arte",
                    "Ver divulgação"
                );

                verArte.type = "button";

                const seta = elemento("span", "");

                seta.innerHTML = icones.seta;

                verArte.appendChild(seta);


                // ABRIR MODAL

                miniatura.addEventListener(
                    "click",
                    () => abrirImagem(
                        imagemUrl,
                        nomeEvento,
                        miniatura
                    )
                );

                verArte.addEventListener(
                    "click",
                    () => abrirImagem(
                        imagemUrl,
                        nomeEvento,
                        verArte
                    )
                );


                // REMOVE IMAGEM CASO NÃO CARREGUE

                imagem.addEventListener(
                    "error",
                    () => {

                        miniatura.remove();
                        verArte.remove();

                    },
                    { once: true }
                );


                conteudo.appendChild(verArte);

                card.appendChild(miniatura);

            }


            lista.appendChild(card);

        });

    }


    // =====================================
    // NAVEGAÇÃO DOS MESES
    // =====================================

    anterior.addEventListener("click", () => {

        mes--;

        if (mes < 0) {

            mes = 11;
            ano--;

        }

        renderizar();

    });

    proximo.addEventListener("click", () => {

        mes++;

        if (mes > 11) {

            mes = 0;
            ano++;

        }

        renderizar();

    });


    // =====================================
    // FIREBASE
    // =====================================

    lista.textContent =
        "Carregando programação...";

    const consulta = query(

        collection(db, "eventos"),

        where("publicado", "==", true)

    );

    onSnapshot(

        consulta,

        resultado => {

            eventos = resultado.docs.map(doc => ({

                id: doc.id,

                ...doc.data()

            }));

            renderizar();

        },

        erro => {

            console.error(erro);

            lista.textContent =
                "Não foi possível carregar a programação.";

        }

    );

}
