
var chisongeli = table;
var ruo = ee.FeatureCollection("projects/solid-study-478109-a3/assets/ruo_gorge");
var blocks = ruo.merge(chisongeli);
 
Map.centerObject(blocks, 11);
Map.addLayer(ruo, {color: '00A651'}, 'Ruo Gorge');
Map.addLayer(chisongeli, {color: 'FF8C00'}, 'Chisongeli');

print('Ruo area (ha):', ruo.geometry().area(1).divide(10000));
print('Chisongeli area (ha):', chisongeli.geometry().area(1).divide(10000));



//  SENTINEL-2 IMAGE PREPARATION

var studyArea = blocks;

function maskS2clouds(image) {
  var qa = image.select('QA60');
  var cloudBitMask = 1 << 10;
  var cirrusBitMask = 1 << 11;
  var mask = qa.bitwiseAnd(cloudBitMask).eq(0)
    .and(qa.bitwiseAnd(cirrusBitMask).eq(0));
  return image.updateMask(mask).divide(10000);
}


var s2_2020 = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
  .filterBounds(studyArea)
  .filterDate('2020-09-01', '2021-01-01')
  .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 50))
  .map(maskS2clouds);


var s2_2021 = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
  .filterBounds(studyArea)
  .filterDate('2021-09-01', '2022-01-01')
  .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 50))
  .map(maskS2clouds);

// 5. Creating Cloud Free Median Composites for Both Periods
var composite2020 = s2_2020.median().clip(studyArea);
var composite2021 = s2_2021.median().clip(studyArea);
// 6. Defining visualization parameters for false color composites
var visParams = {
  bands: ['B8', 'B4', 'B3'], 
  min: 0.0,
  max: 0.4
};


Map.addLayer(composite2020, visParams, 'S2 2020 Composite (False Color)');
Map.addLayer(composite2021, visParams, 'S2 2021 Composite (False Color)');

print('2020 Image Count:', s2_2020.size());
print('2021 Image Count:', s2_2021.size());



// CALCULATING VEGETATION INDICES



function calculateIndices(image) {
  
  var ndvi = image.normalizedDifference(['B8', 'B4']).rename('NDVI');
  
  var evi = image.expression(
    '2.5 * ((NIR - Red) / (NIR + 6 * Red - 7.5 * Blue + 1))', {
      'NIR': image.select('B8'),
      'Red': image.select('B4'),
      'Blue': image.select('B2')
    }).rename('EVI');
    
  var ndmi = image.normalizedDifference(['B8', 'B11']).rename('NDMI');
  var nbr = image.normalizedDifference(['B8', 'B12']).rename('NBR');
  return image.addBands([ndvi, evi, ndmi, nbr]);
}

// Apply the index calculations to cloud free composites
var composite2020Indices = calculateIndices(composite2020)
var composite2021Indices = calculateIndices(composite2021)

// Visualize NDVI on the map
var ndviVis = {min: 0.0, max: 0.8, palette: ['brown', 'yellow', 'green']};
Map.addLayer(composite2020Indices.select('NDVI').clip(studyArea), ndviVis, 'NDVI 2020');
Map.addLayer(composite2021Indices.select('NDVI').clip(studyArea), ndviVis, 'NDVI 2021');

// Visualize NDMI (Moisture Index) on the map
var ndmiVis = {min: -0.2, max: 0.6, palette: ['brown', 'white', 'blue']};
Map.addLayer(composite2020Indices.select('NDMI').clip(studyArea), ndmiVis, 'NDMI 2020 (Moisture)');
Map.addLayer(composite2021Indices.select('NDMI').clip(studyArea), ndmiVis, 'NDMI 2021 (Moisture)');

// Visualize NBR (Burn Ratio / Disturbance) on the map
var nbrVis = {min: -0.5, max: 0.8, palette: ['red', 'yellow', 'green']};
Map.addLayer(composite2020Indices.select('NBR').clip(studyArea), nbrVis, 'NBR 2020');
Map.addLayer(composite2021Indices.select('NBR').clip(studyArea), nbrVis, 'NBR 2021');




// SUPERVISED RANDOM FOREST CLASSIFICATION


// 1. Merging
var trainingPoints = Dense_forest.merge(Open_forest)
                                 .merge(Shrubs)
                                 .merge(bare_lands);

// 2. Defining the indices
var trainingBands = ['B2', 'B3', 'B4', 'B8', 'B11', 'B12', 'NDVI', 'EVI', 'NDMI', 'NBR'];

// 3. Extracting
var trainingData = composite2020Indices.select(trainingBands).sampleRegions({
  collection: trainingPoints,
  properties: ['class'],
  scale: 10 // Sentinel-2 spatial resolution
});

// 4. Train the Random Forest Classifier (using 50 decision trees for robust accuracy)
var classifier = ee.Classifier.smileRandomForest(50).train({
  features: trainingData,
  classProperty: 'class',
  inputProperties: trainingBands
});

// 5. Classify both the 2020 and 2021 composites using the trained model
var classified2020 = composite2020Indices.select(trainingBands).classify(classifier).clip(studyArea);
var classified2021 = composite2021Indices.select(trainingBands).classify(classifier).clip(studyArea);

// 6. Define Custom Visualization Palette for the 4 Classes
// 1: Dense Forest (Dark Green), 2: Open Forest (Light Green), 3: Shrubs (Yellow), 4: Bare Lands (Brown)
var classVis = {
  min: 1,
  max: 4,
  palette: ['006600', '99cc33', 'ffcc00', 'cc6633']
};

// 7. Add Classified Maps to the Map Viewer
Map.addLayer(classified2020, classVis, 'Vegetation Classification 2020');
Map.addLayer(classified2021, classVis, 'Vegetation Classification 2021');


var validationPolygons = val_Dense_forest.merge(val_Open_forest)
                                         .merge(val_Shrubs)
                                         .merge(val_bare_lands);

// 2. Sample the 2020 classified map at validation locations
var validationData = classified2020.sampleRegions({
  collection: validationPolygons,
  properties: ['class'],
  scale: 10
});

// 3. Generate Confusion Matrix (Rows = Reference 'class', Columns = Predicted 'classification')
var confusionMatrix = validationData.errorMatrix('class', 'classification');

print('--- ACCURACY ASSESSMENT (2020) ---');
print('Validation Sample Count:', validationData.size());
print('Confusion Matrix:', confusionMatrix);
print('Overall Accuracy:', confusionMatrix.accuracy());
print('Kappa Coefficient:', confusionMatrix.kappa());
print('Producer Accuracy (per class 1-4):', confusionMatrix.producersAccuracy());
print('User Accuracy (per class 1-4):', confusionMatrix.consumersAccuracy());


// Quick diagnostic check on validationData
print('Unique reference class values:', validationData.aggregate_histogram('class'));
print('Unique predicted classification values:', validationData.aggregate_histogram('classification'));






// ==========================================
// PART E: EXPORT TO GOOGLE DRIVE (STEP 20)
// ==========================================

// 1. Export 2020 Classified Map (GeoTIFF)
Export.image.toDrive({
  image: classified2020.toByte(),
  description: 'Ruo_Chisongeli_Classification_2020',
  folder: 'GEE_Mulanje_Project',
  fileNamePrefix: 'Ruo_Chisongeli_LC_2020',
  region: studyArea.geometry(),
  scale: 10,
  crs: 'EPSG:32736',
  maxPixels: 1e13
});

// 2. Export 2021 Classified Map (GeoTIFF)
Export.image.toDrive({
  image: classified2021.toByte(),
  description: 'Ruo_Chisongeli_Classification_2021',
  folder: 'GEE_Mulanje_Project',
  fileNamePrefix: 'Ruo_Chisongeli_LC_2021',
  region: studyArea.geometry(),
  scale: 10,
  crs: 'EPSG:32736',
  maxPixels: 1e13
});

// 3. Export Validation Sample Table (CSV)
Export.table.toDrive({
  collection: validationData,
  description: 'Validation_Results_2020',
  folder: 'GEE_Mulanje_Project',
  fileNamePrefix: 'Validation_Samples_2020',
  fileFormat: 'CSV'
});

