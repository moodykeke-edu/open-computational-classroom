"use strict";
const methods={...coreMethods,...labMethods,...teachingMethods};
const methodShelves=[
  ["提问与解题","Questions and strategies",["socrates","polya","model","analogy","reverse","construct"]],
  ["数与论证","Number and proof",["peano","induction","invariant","counterexample","bounds","cases","counting"]],
  ["实验与计算","Experiments and computation",["algorithm","experiment","sampling","error"]],
  ["常用教学策略","Classroom practice",["worked","retrieval","dialogue","mastery"]],
  ["探究与设计","Learning by design",["constructionism","failure","udl"]],
  ["批判与前沿","Critical and emerging perspectives",["critical","ai"]]
];
const methodIds=methodShelves.flatMap(row=>row[2]);
const methodSections=[
  ["origin","问题的来历","Origins"],["use","怎样操作","How to use it"],
  ["example","推演一例","Worked example"],["pitfall","适用边界","Limits"],
  ["question","再追问一步","A question to pursue"],["tryIt","回到实验","Try it"]
];
const methodLessons={
  polya:"golden",socrates:"ring",peano:"ant",induction:"sierpinski",counterexample:"noise",
  invariant:"rules",bounds:"maze",reverse:"proof",model:"maze",construct:"15",analogy:"sierpinski",
  cases:"rules",counting:"polyhedra",experiment:"texture",sampling:"noise",error:"golden",algorithm:"ring",
  worked:"maze",retrieval:"ant",dialogue:"golden",constructionism:"polyhedra",failure:"noise",
  mastery:"proof",udl:"timber",critical:"ring",ai:"rules"
};
const methodConcepts={
  model:["point","metric","grid","model","space","field3d","section3d","projection","band"],
  bounds:["lower","graph","grid"], algorithm:["frontier","bfs","dfs","state","change"],
  peano:["state","change","recursion","induction"],induction:["induction","recursion","proof","all","parity","xor"],
  reverse:["inverse","proof","state"],counterexample:["example","all","period","expectation"],
  invariant:["parity","local","xor","symmetry","euler"], cases:["cases","neighborhood","truthTable","local"],
  construct:["polygon","space","dihedral","volume","scaling"],counting:["incidence","polyhedron","dual","deficit","euler"],
  analogy:["recursion","scaling","projection"], experiment:["experiment","seed","uv","texel","bilinear","sampling","channel","normal","rough","mae"],
  sampling:["sample","sampling","expectation","tiling","noise","correlation"],error:["goldenRatio","tolerance","metric","mae"],
  polya:["goldenRatio","model"],socrates:["lower","dfs"],critical:["graph"],ai:["truthTable","experiment"],
  mastery:["inverse"],dialogue:["tolerance"],udl:["section3d"],failure:["tiling"],worked:["lower"],
  retrieval:["change"],constructionism:["dual"]
};
const lessonMethods={
  maze:["model","bounds","worked"],ring:["socrates","algorithm","critical"],ant:["peano","retrieval","counterexample"],
  sierpinski:["analogy","induction"],rules:["cases","invariant","ai"],proof:["reverse","mastery","induction"],
  texture:["experiment","sampling","model"],noise:["counterexample","sampling","failure"],
  timber:["model","udl","construct"],polyhedra:["counting","construct","constructionism"],golden:["polya","error","dialogue"],
  universe:["model","invariant","experiment"]
};
const geometryMethods=[
  "construct","counting","cases","counting","invariant","invariant","polya","counterexample","constructionism",
  "bounds","cases","counting","error","invariant","construct","model","analogy","construct","model","counterexample",
  "analogy","construct","induction","counting","experiment"
];
