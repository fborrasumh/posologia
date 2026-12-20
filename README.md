# PosologIA

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25305671.svg)](https://doi.org/10.5281/zenodo.25305671)

Laboratorio de pacientes virtuales para aprender farmacocinética poblacional. Aplicación web de un solo fichero para la asignatura 8780, Análisis Farmacocinético y Farmacodinámico II (Máster Universitario en Farmacocinética Clínica e Individualización Posológica, UMH).

> **Uso docente.** Los fármacos, los modelos y los pacientes son ficticios. No sirve para dosificar a personas.

**Usar la app:** https://fborrasumh.github.io/posologia/

**Idiomas:** español (por defecto), inglés y portugués; selector en la barra superior (o `?lang=en` / `?lang=pt`).

## Qué hace

- **Leer el modelo** (unidad 2): aplicar covariables, pasar de CV a ω² e interpretar RSE y shrinkage. Reconoce los errores típicos.
- **Simular** (unidad 4): 500 pacientes por pauta, probabilidad de alcanzar la diana y comparación de todas las pautas.
- **Ajuste bayesiano** (unidad 3): búsqueda manual del paciente, MAP, incertidumbre a posteriori y análisis de sensibilidad.
- **Decidir la dosis** (unidades 3 y 4): se administra y se descubren los valores verdaderos del paciente virtual. Exporta informe Word y código R.
- **Validar** (unidad 5): cinco errores de transcripción y tres escenarios de capacidad predictiva, con VPC y error de predicción.
- **PKPD** (unidad 6): Emax, Emax sigmoide, compartimento de efecto y respuesta indirecta, con un reto de identificación.
- **Práctica tipo test**: 42 preguntas y 8 generadores de problemas numéricos, con repaso espaciado, diagnóstico inicial, simulacro y prueba final reservada.
- **Profesorado**: casos reproducibles por código, agregación de ficheros de progreso, revisión del banco y exportación a Moodle (GIFT).

## Cómo se usa la IA

Es opcional y solo interviene en el Tutor socrático y en «Enseña a la IA», con la clave de OpenAI, Google Gemini o Anthropic Claude de cada persona. No calcula ni corrige los ejercicios. No recibe la solución del caso, y el código elimina de sus respuestas las frases que contengan un resultado.

## Comprobaciones

- El ajuste MAP coincide con un cálculo independiente en R (Runge-Kutta y `optim`) en 15 casos: diferencia máxima de 0,0001 en η y en la función objetivo.
- `node tests/nucleo_test.js`: lógica pura.
- `NODE_MODULES=… python3 tests/smoke_test.py`: interfaz con IA simulada, sin red, móvil, CPU ralentizada y reglas WCAG 2.2 A/AA de axe-core en 12 pantallas y 3 idiomas. Una prueba automática no sustituye a una auditoría de accesibilidad.

## Privacidad

El progreso y la clave se guardan solo en el navegador. Al proveedor de IA sale lo que se escribe en el Tutor y los datos visibles del caso, con correos, teléfonos y DNI enmascarados y con aviso previo. El fichero de progreso solo sale si el estudiante lo entrega.

## Límites

- Cinética lineal de uno o dos compartimentos; η solo en CL y V, independientes; sin variabilidad entre ocasiones.
- El banco de preguntas es una propuesta pendiente de validación por el profesorado.
- El diagnóstico y la prueba final no están equiparados estadísticamente.
- No hay datos de que la app mejore el aprendizaje. Para investigarlo y publicar hacen falta la aprobación del comité de ética, consentimiento informado y, a ser posible, un grupo de comparación.

## Adaptarla a otra asignatura

Los textos de la guía, las unidades y las preguntas están en `src/curriculum.js`; los fármacos, en `FARMACOS` (`src/nucleo.js`). Después, `python3 build.py`.

## Autoría

Fernando Borrás Rocher, Amelia Ramón López y José Ricardo Nalda Molina (Universidad Miguel Hernández de Elche).

Construida a partir de la Guía Docente 2026-2027 de la asignatura 8780.

ORCID: Fernando Borrás Rocher [0000-0002-5519-4573](https://orcid.org/0000-0002-5519-4573) · Amelia Ramón López [0000-0002-2848-4743](https://orcid.org/0000-0002-2848-4743) · José Ricardo Nalda Molina [0000-0001-7183-6372](https://orcid.org/0000-0001-7183-6372)

## Cómo citar

Borrás Rocher, F., Ramón López, A. y Nalda Molina, J. R. (2026). *PosologIA* (v1.0.0) [Software]. (DOI en trámite)

## Licencia

MIT. Véase [LICENSE](LICENSE).
