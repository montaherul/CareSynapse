// JS inference for the exported sklearn RandomForest readmission Pipeline
// (ml/export_readmission_js.py -> ai/readmissionModel.json).
// Reproduces: SimpleImputer + StandardScaler (numeric), SimpleImputer +
// OneHotEncoder(handle_unknown=ignore) (categorical), then mean tree probabilities.
// Offline Kaggle-trained model; simulated demo use only, not a clinical decision.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const modelPath = path.join(path.dirname(fileURLToPath(import.meta.url)), 'readmissionModel.json');
const MODEL = JSON.parse(readFileSync(modelPath, 'utf8'));

const isMissing = (v) => v === undefined || v === null || v === '' || (typeof v === 'number' && Number.isNaN(v));

export function buildReadmissionVector(features = {}) {
  const vector = [];
  const num = MODEL.numeric;
  num.features.forEach((feature, i) => {
    let value = features[feature];
    if (isMissing(value)) value = num.impute[i];
    const numeric = Number(value);
    vector.push((numeric - num.mean[i]) / num.scale[i]);
  });
  const cat = MODEL.categorical;
  cat.features.forEach((feature, i) => {
    let value = features[feature];
    if (isMissing(value)) value = cat.impute[i];
    const categories = cat.categories[i];
    const index = categories.indexOf(String(value));
    categories.forEach((_, j) => vector.push(j === index ? 1 : 0));
  });
  return vector;
}

function treeProbability(tree, vector) {
  let node = 0;
  while (tree.left[node] !== -1) {
    node = vector[tree.feature[node]] <= tree.threshold[node] ? tree.left[node] : tree.right[node];
  }
  return tree.proba1[node];
}

export function predictReadmission(features = {}) {
  const vector = buildReadmissionVector(features);
  const probability =
    MODEL.trees.reduce((sum, tree) => sum + treeProbability(tree, vector), 0) / MODEL.trees.length;
  const rounded = Math.round(probability * 10000) / 10000;
  return {
    readmission_probability: rounded,
    predicted_readmitted: rounded >= MODEL.threshold,
    threshold: MODEL.threshold,
    label: 'simulated_offline_model',
    disclaimer: 'Offline Kaggle-trained demo model (AUC 0.5632); advisory only, not a clinical decision.',
  };
}
