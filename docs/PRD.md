# Product requirements

## Problem

High-power AI chips concentrate hundreds of watts in a few square centimetres. Choosing the materials that carry that heat away means balancing conductivity, joint resistance, weight, cost and supply before anyone has built a prototype. Full CFD and FEA tools answer the question well, but they are slow to set up and hard to get access to.

## Who it is for

Thermal and packaging engineers at the early-choice stage, materials researchers who want to know whether a new composite would matter in a real stack, and students.

## What it must do

| Priority | Requirement | Status |
|---|---|---|
| P0 | Studio with editable stack, 3D view and results | Done |
| P0 | Sourced materials library with search, filters, comparison and custom entries | Done |
| P0 | Analytical 1D solver | Done |
| P0 | Numerical optimizer with constraints, Pareto set and progress | Done |
| P0 | Comparison of two to four designs under matched conditions | Done |
| P0 | Methodology page and automated validation | Done |
| P1 | Spatial solver | Done, in 3D rather than the 2D first planned |
| P1 | Composite Material Forge | Done |
| P1 | Impact analysis | Done |
| P1 | Saved projects, JSON, CSV and PDF export | Done |
| P1 | Plain-language explanations | Done with rules, not a language model |
| P2 | Transient simulation | Left out |
| P2 | Several processors, complex cooling geometry, cloud projects | Left out |

## What it is not

It is not a monitoring dashboard, a chatbot, a replacement for validated CFD or FEA, or evidence that a material performs as predicted.
