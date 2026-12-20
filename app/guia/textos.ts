// Textos do guia público (INOVA_MECTEC_Central.pdf, operação básica YB6-08).
const pt={
 codigo:'pt-BR',titulo:'Guia de operação',pergunta:'Guia rápido sem cadastro',menu:'Menu',idioma:'Idioma',baixar:'Baixar o guia em PDF',
 lavadora:{nome:'Lavadora',resumo:'Escolher o programa e iniciar',foto:'Painel da lavadora com o programa Lavagem Normal na tela e a tecla F2 em destaque'},
 secadora:{nome:'Secadora',resumo:'Selecionar o ciclo de secagem',foto:'Painel da secadora com o programa Secagem Rápida na tela e a tecla PGM em destaque'},
 pagamento:{nome:'Pagamento',resumo:'Já paguei e a máquina não liberou',aviso:'Não pague novamente',texto:'Enquanto o visor mostrar “Aguardando pagamento”, espere a liberação. Se o terminal já aprovou e a tela não mudar, anote o horário e o número da máquina. Procure a equipe local antes de tentar de novo.'},
 escolha:['Escolha com as setas','Após a liberação, use as setas para destacar o programa adequado à carga. Confira o nome.'],
 inicio:'Para iniciar, pressione',confira:'Confira a tecla indicada no rodapé do visor. Se aparecer “Aguardando pagamento”, aguarde a liberação.',
 area:'Manuais técnicos',acesso:'Peça acesso pelo botão abaixo. Já tem autorização? Use o mesmo botão e navegador do cadastro.',abrir:'Pedir acesso ou abrir manuais',
}
type Textos=typeof pt
const en:Textos={
 codigo:'en',titulo:'Operating guide',pergunta:'Quick guide without sign-up',menu:'Menu',idioma:'Language',baixar:'Download the guide as a PDF',
 lavadora:{nome:'Washer',resumo:'Choose a program and start',foto:'Washer panel showing the Lavagem Normal program, with the F2 key highlighted'},
 secadora:{nome:'Dryer',resumo:'Select a drying cycle',foto:'Dryer panel showing the Secagem Rápida program, with the PGM key highlighted'},
 pagamento:{nome:'Payment',resumo:'I paid but the machine is still locked',aviso:'Do not pay again',texto:'While “Aguardando pagamento” is displayed, wait for the machine to unlock. If the terminal approved payment but the screen has not changed, note the time and machine number. Ask staff for help before trying again.'},
 escolha:['Select with the arrows','Once enabled, use the arrows to highlight the right program for the load. Check its name.'],
 inicio:'To start, press',confira:'Check the key shown at the bottom of the display. If you see “Aguardando pagamento”, wait for payment confirmation.',
 area:'Technical manuals',acesso:'Request access below. Already approved? Use the same button in the browser you signed up with.',abrir:'Request access or open manuals',
}
const es:Textos={
 codigo:'es',titulo:'Guía de uso',pergunta:'Guía rápida sin registro',menu:'Menú',idioma:'Idioma',baixar:'Descargar la guía en PDF',
 lavadora:{nome:'Lavadora',resumo:'Elegir el programa e iniciar',foto:'Panel de la lavadora con el programa Lavagem Normal en pantalla y la tecla F2 resaltada'},
 secadora:{nome:'Secadora',resumo:'Elegir el ciclo de secado',foto:'Panel de la secadora con el programa Secagem Rápida en pantalla y la tecla PGM resaltada'},
 pagamento:{nome:'Pago',resumo:'Ya pagué y la máquina no se habilita',aviso:'No vuelvas a pagar',texto:'Si aparece “Aguardando pagamento”, espera la habilitación. Si el terminal aprobó el pago y la pantalla no cambia, anota la hora y el número de la máquina. Habla con el personal antes de volver a intentarlo.'},
 escolha:['Elige con las flechas','Cuando se habilite, usa las flechas para elegir el programa adecuado. Confirma el nombre.'],
 inicio:'Para iniciar, pulsa',confira:'Comprueba la tecla indicada al pie de la pantalla. Si aparece “Aguardando pagamento”, espera la habilitación.',
 area:'Manuales técnicos',acesso:'Solicita acceso abajo. ¿Ya tienes autorización? Usa el mismo botón en el navegador donde te registraste.',abrir:'Solicitar acceso o abrir manuales',
}
export const idiomas={pt,en,es}
export type Idioma=keyof typeof idiomas
export const telas=['lavadora','secadora','pagamento'] as const
export type Tela=typeof telas[number]
// Foto de cada opção na página inicial (public/guia-publico).
export const capa:Record<Tela,string>={lavadora:'lavadora',secadora:'secadora',pagamento:'secadora-pagamento'}
