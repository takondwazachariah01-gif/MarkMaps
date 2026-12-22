# Land Cover Classification: Ruo Gorge and Chisongeli (2020 to 2021)

![Mulanje Land Cover Comparison](maps/Mulanje_LULC_2020_2021.png)

## Project Background
This project compares land cover changes between 2020 and 2021 across Ruo Gorge and Chisongeli on Mulanje Mountain, Malawi. The goal was to map forest canopy and surface cover dynamics across two ecologically sensitive mountain zones using freely available satellite imagery and open source GIS tools.

## Data and Workflow
I used 10 meter Copernicus Sentinel 2 Surface Reflectance imagery in Google Earth Engine to classify four main land cover types: Dense Forest, Open Forest, Shrubs, and Bare Lands. After running a supervised Random Forest classification in Google Earth Engine for both years, I exported the classified rasters and designed the final side by side map layout in QGIS using the WGS 84 / UTM Zone 36S coordinate system (EPSG:32736).

## Accuracy and Observations
The classification achieved an overall accuracy of 60.32% with a Kappa coefficient of 0.44. Working on rugged terrain like Mulanje Mountain introduces heavy topographic shadows inside deep gorges, alongside spectral overlap between dense and open forest canopies. Future improvements to this workflow would include applying topographic illumination corrections and combining elevation data from a Digital Elevation Model with optical bands to better separate forest classes on steep slopes.

## Repository Contents
1. `maps/Mulanje_LULC_2020_2021.png` contains the final 300 DPI side by side map comparison exported from QGIS.
2. `scripts/ruo_chisongeli_rf_classification.js` contains the Google Earth Engine script used to filter Sentinel 2 imagery, train the Random Forest model, and run the accuracy assessment.

## Author
Takondwa Mark Zachariah  
BSc Geographic Information Systems, Malawi University of Science and Technology (MUST)
