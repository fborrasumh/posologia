/* ── código R del caso (solo R base, sin paquetes). Integra las ecuaciones diferenciales por Runge-Kutta: es un cálculo independiente del de la app ── */
function scriptR(f, pac, d, tau, obs, com = {}) {
  const tv = tipicos(f, pac), v = a => `c(${a.join(', ')})`, n6 = x => +x.toPrecision(8), ut = f.ut === 'h' ? 'h' : 'd', c = k => com[k] || k;
  return `# PosologIA · ${c('caso')} · ${f.id} (${c('ficticio')})
# ${c('solo')}

# 1. ${c('Parametros tipicos de este paciente (covariables ya aplicadas)')}
CL  <- ${n6(tv.CL)}   # L/${ut}
V   <- ${n6(tv.V)}   # L
${f.comp === 2 ? `Q   <- ${tv.Q}; V2 <- ${tv.V2}` : `ka  <- ${f.ka}   # 1/${ut}`}
w2  <- ${v(['CL', 'V'].map(k => n6(cvAOmega2(f.cv[k]))))}   # omega^2 = log(1 + CV^2)
prop <- ${f.prop}; add <- ${f.add}   # ${c('error residual')}

# 2. ${c('Pauta y niveles medidos')}
dosis <- ${d}; tau <- ${tau}; n <- ${N_DOSIS_TDM}
t_obs <- ${v(obs.map(o => n6(o.t)))}
y_obs <- ${v(obs.map(o => o.y))}

# 3. ${c('Modelo: ecuaciones diferenciales resueltas con Runge-Kutta de orden 4')}
conc <- function(eta, tiempos, h = tau / 600) {
  cl <- CL * exp(eta[1]); v <- V * exp(eta[2])
${f.via === 'inf' ? `  tinf <- ${f.tinf}
  deriv <- function(a, r) c(r - (cl / v) * a[1] - (Q / v) * a[1] + (Q / V2) * a[2],
                            (Q / v) * a[1] - (Q / V2) * a[2])
  avanza <- function(a, dt, r) {
    m <- max(1, ceiling(dt / h)); s <- dt / m
    for (i in seq_len(m)) {
      k1 <- deriv(a, r); k2 <- deriv(a + s / 2 * k1, r)
      k3 <- deriv(a + s / 2 * k2, r); k4 <- deriv(a + s * k3, r)
      a <- a + s / 6 * (k1 + 2 * k2 + 2 * k3 + k4)
    }
    a
  }
  ini <- (seq_len(n) - 1) * tau; cortes <- sort(unique(c(ini, ini + tinf, tiempos)))
  a <- c(0, 0); t <- 0; out <- numeric(0)
  for (q in cortes) {
    r <- if (any(t >= ini - 1e-9 & t < ini + tinf - 1e-9)) dosis / tinf else 0
    if (q > t) { a <- avanza(a, q - t, r); t <- q }
    out[as.character(q)] <- a[1] / v
  }
  unname(out[as.character(tiempos)])` : `  deriv <- function(a) c(-ka * a[1], ka * a[1] - (cl / v) * a[2])
  avanza <- function(a, dt) {
    m <- max(1, ceiling(dt / h)); s <- dt / m
    for (i in seq_len(m)) {
      k1 <- deriv(a); k2 <- deriv(a + s / 2 * k1)
      k3 <- deriv(a + s / 2 * k2); k4 <- deriv(a + s * k3)
      a <- a + s / 6 * (k1 + 2 * k2 + 2 * k3 + k4)
    }
    a
  }
  ini <- (seq_len(n) - 1) * tau; cortes <- sort(unique(c(ini, tiempos)))
  a <- c(0, 0); t <- 0; out <- numeric(0)
  for (q in cortes) {
    if (q > t) { a <- avanza(a, q - t); t <- q }
    out[as.character(q)] <- a[2] / v          # ${c('se mide antes de la dosis')}
    if (any(abs(q - ini) < 1e-9)) a[1] <- a[1] + dosis
  }
  unname(out[as.character(tiempos)])`}
}

# 4. ${c('Funcion objetivo MAP: datos + informacion a priori')}
ofv <- function(eta) {
  f  <- conc(eta, t_obs)
  s2 <- (prop * f)^2 + add^2
  sum((y_obs - f)^2 / s2 + log(s2)) + sum(eta^2 / w2)
}
ajuste <- optim(c(0, 0), ofv, control = list(reltol = 1e-12))
cat("eta:", round(ajuste$par, 4), "\\n")
cat("CL individual:", round(CL * exp(ajuste$par[1]), 4), "  V individual:", round(V * exp(ajuste$par[2]), 4), "\\n")
cat("OFV:", round(ajuste$value, 4), "\\n")
`;
}
