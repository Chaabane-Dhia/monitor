import { useState, useMemo, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

// Import analysis calculation helpers
import {
  calculateElectricityCarbonFootprint,
  calculateGasCarbonFootprint,
  calculateWaterCarbonFootprint,
  calculateElectricityCost,
  calculateGasCost,
  calculateWaterCost,
  convertLitersToCubicMeters,
  calculatePowerFactor,
} from '../utils/analysisCalculations';

import { useWebSocket } from '../context/WebSocketContext'; 
import { Sensor, Machine, Factory, SensorReading } from '../types';

// Reusing the Card component (adjusted to accept an array of subValues for flexibility)
interface AnalysisCardProps {
  title: string;
  value: string;
  subValues?: { label: string; value: string; colorClass?: string }[];
}

function AnalysisCard({ title, value, subValues }: AnalysisCardProps) {
  return (
    <div className="bg-gray-900 rounded-xl p-4 shadow flex flex-col justify-between h-52">
      <h4 className="text-sm text-gray-400 mb-2">{title}</h4>
      <p className="text-2xl font-bold text-cyan-400">{value}</p>
      {subValues && subValues.length > 0 && (
        <div className="mt-auto pt-2 border-t border-gray-700">
          {subValues.map((sub, index) => (
            <p key={index} className={`text-sm font-medium ${sub.colorClass || 'text-gray-300'} ${index > 0 ? 'mt-1' : ''}`}>
              {sub.label}: {sub.value}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

// Helper function to get total consumption for a given sensor type within a date range
const getTotalConsumptionForSensors = (
  sensors: Sensor[],
  sensorNameIncludes: string,
  startDate: Date,
  endDate: Date,
): number => {
  const relevantSensors = sensors.filter(s => s.name.includes(sensorNameIncludes));
  let totalConsumption = 0;

  relevantSensors.forEach(sensor => {
    const readingsInPeriod = sensor.readings.filter(
      r => r.timestamp.getTime() >= startDate.getTime() && r.timestamp.getTime() <= endDate.getTime()
    );
    totalConsumption += readingsInPeriod.reduce((sum, r) => sum + r.value, 0);
  });

  return totalConsumption;
};

// Color palette for PieChart
const BILL_COLORS = ['#8884d8', '#82ca9d', '#ffc658']; // Purple, Green, Yellow
const CARBON_COLORS = ['#ff7300', '#00C49F', '#FFBB28']; // Orange, Cyan, Gold
const GREEN_COVERAGE_COLORS = ['#33b860', '#cc0000']; // Dark Green, Red


export default function AnalysisPage() {
  const navigate = useNavigate();
  // Use data from WebSocketContext
  const { liveFactories, liveMachines, liveSensors, isLoadingData } = useWebSocket();

  const [selectedFactoryId, setSelectedFactoryId] = useState<string | null>(null);
  const [startDate, setStartDate] = useState<Date>(() => {
    const d = new Date();
    d.setMonth(d.getMonth() - 1); // Default to 1 month ago
    return d;
  });
  const [endDate, setEndDate] = useState<Date>(new Date());

  // Effect to set initial selected factory once data is loaded
  useEffect(() => {
    if (!isLoadingData && liveFactories.length > 0 && selectedFactoryId === null) {
      setSelectedFactoryId(liveFactories[0].id);
    }
  }, [isLoadingData, liveFactories, selectedFactoryId]);

  const selectedFactory = useMemo(() => {
    return liveFactories.find(f => f.id === selectedFactoryId);
  }, [liveFactories, selectedFactoryId]);

  const machinesInSelectedFactory = useMemo(() => {
    if (!selectedFactory) return [];
    const machineIdsInFactory = new Set(selectedFactory.machines);
    return liveMachines.filter(machine => machineIdsInFactory.has(machine.id));
  }, [liveMachines, selectedFactory]);

  const sensorsInSelectedFactory = useMemo(() => {
    if (!selectedFactory || machinesInSelectedFactory.length === 0) return [];

    const sensorIdsInFactory = new Set<string>();
    machinesInSelectedFactory.forEach(machine => {
      machine.sensors.forEach(sensorId => sensorIdsInFactory.add(sensorId));
    });
    if (selectedFactory.greenEnergySensorId) {
      sensorIdsInFactory.add(selectedFactory.greenEnergySensorId);
    }
    return liveSensors.filter(sensor => sensorIdsInFactory.has(sensor.id));
  }, [liveSensors, selectedFactory, machinesInSelectedFactory]);


  // --- Calculate Total Consumptions/Productions for the selected period ---
  const totalActiveEnergyKwh = useMemo(() => {
    return getTotalConsumptionForSensors(sensorsInSelectedFactory, "Active Energy Sensor", startDate, endDate);
  }, [sensorsInSelectedFactory, startDate, endDate]);

  const totalReactiveEnergyKvarh = useMemo(() => {
    return getTotalConsumptionForSensors(sensorsInSelectedFactory, "Reactive Energy Sensor", startDate, endDate);
  }, [sensorsInSelectedFactory, startDate, endDate]);

  const totalWaterLiters = useMemo(() => {
    return getTotalConsumptionForSensors(sensorsInSelectedFactory, "Water Flow Sensor", startDate, endDate);
  }, [sensorsInSelectedFactory, startDate, endDate]);

  const totalGasNm3 = useMemo(() => {
    return getTotalConsumptionForSensors(sensorsInSelectedFactory, "Gas Pressure Sensor", startDate, endDate);
  }, [sensorsInSelectedFactory, startDate, endDate]);

  const totalGreenEnergyKwh = useMemo(() => {
    const greenSensor = sensorsInSelectedFactory.find(s => selectedFactory?.greenEnergySensorId && s.id === selectedFactory.greenEnergySensorId);
    if (!greenSensor) return 0;
    const readingsInPeriod = greenSensor.readings.filter(
      r => r.timestamp.getTime() >= startDate.getTime() && r.timestamp.getTime() <= endDate.getTime()
    );
    return readingsInPeriod.reduce((sum, r) => sum + r.value, 0);
  }, [sensorsInSelectedFactory, selectedFactory, startDate, endDate]);


  // --- Financial and Environmental Analysis ---

  // Power Factor Calculation
  const powerFactor = useMemo(() => {
    return calculatePowerFactor(totalActiveEnergyKwh, totalReactiveEnergyKvarh);
  }, [totalActiveEnergyKwh, totalReactiveEnergyKvarh]);

  // Electricity Costs (with and without penalty)
  const electricityCostWithPenalty = useMemo(() => calculateElectricityCost(totalActiveEnergyKwh, totalReactiveEnergyKvarh, true), [totalActiveEnergyKwh, totalReactiveEnergyKvarh]);
  const electricityCostWithoutPenalty = useMemo(() => calculateElectricityCost(totalActiveEnergyKwh, totalReactiveEnergyKvarh, false), [totalActiveEnergyKwh, totalReactiveEnergyKvarh]);
  const electricityCarbonFootprint = useMemo(() => calculateElectricityCarbonFootprint(totalActiveEnergyKwh), [totalActiveEnergyKwh]);

  // Natural Gas
  const gasCost = useMemo(() => calculateGasCost(totalGasNm3), [totalGasNm3]);
  const gasCarbonFootprint = useMemo(() => calculateGasCarbonFootprint(totalGasNm3), [totalGasNm3]);

  // Water
  const totalWaterM3 = useMemo(() => convertLitersToCubicMeters(totalWaterLiters), [totalWaterLiters]);
  const waterCost = useMemo(() => calculateWaterCost(totalWaterM3), [totalWaterM3]);
  const waterCarbonFootprint = useMemo(() => calculateWaterCarbonFootprint(totalWaterM3), [totalWaterM3]);

  // Overall Totals
  const totalFinancialCostWithPenalty = electricityCostWithPenalty + gasCost + waterCost;
  const totalFinancialCostWithoutPenalty = electricityCostWithoutPenalty + gasCost + waterCost;
  const totalCarbonFootprint = electricityCarbonFootprint + gasCarbonFootprint + waterCarbonFootprint;

  // --- Pie Chart Data Preparation ---

  // 1. Bill Distribution Data
  const billData = useMemo(() => [
    { name: 'Electricity', value: electricityCostWithPenalty },
    { name: 'Natural Gas', value: gasCost },
    { name: 'Water', value: waterCost },
  ].filter(entry => entry.value > 0), [electricityCostWithPenalty, gasCost, waterCost]);


  // 2. Carbon Footprint Data
  const carbonFootprintData = useMemo(() => [
    { name: 'Electricity', value: electricityCarbonFootprint },
    { name: 'Natural Gas', value: gasCarbonFootprint },
    { name: 'Water', value: waterCarbonFootprint },
  ].filter(entry => entry.value > 0), [electricityCarbonFootprint, gasCarbonFootprint, waterCarbonFootprint]);


  // 3. Green Energy Coverage Data
  const greenCoverageData = useMemo(() => {
    const coveredByGreen = Math.min(totalGreenEnergyKwh, totalActiveEnergyKwh);
    const fromGrid = totalActiveEnergyKwh - coveredByGreen;

    return [
      { name: 'Covered by Green Energy', value: coveredByGreen },
      { name: 'From Grid', value: fromGrid },
    ].filter(entry => entry.value > 0);
  }, [totalGreenEnergyKwh, totalActiveEnergyKwh]);

  // handleExportReport function using useCallback for performance
  const handleExportReport = useCallback(async () => {
    if (!selectedFactory) {
      alert("Please select a factory before generating the report.");
      return;
    }

    const pdf = new jsPDF('p', 'mm', 'a4'); // Portrait, millimeters, A4 size
    let yOffset = 20; // Initial Y offset for content
    const margin = 15; // Left/Right margin
    const pageWidth = pdf.internal.pageSize.getWidth();

    // --- Report Header ---
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(26);
    pdf.text(`Energy & Environmental Performance Report`, pageWidth / 2, yOffset, { align: 'center' });
    yOffset += 10;

    pdf.setFontSize(18);
    pdf.text(`${selectedFactory.name}`, pageWidth / 2, yOffset, { align: 'center' });
    yOffset += 10;

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(10);
    pdf.text(`Report Generated: ${new Date().toLocaleString()}`, pageWidth / 2, yOffset, { align: 'center' });
    yOffset += 20;

    // --- Section: Executive Summary ---
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(16);
    pdf.text('1. Executive Summary', margin, yOffset);
    yOffset += 8;

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(11);
    const summaryIntro = `This report provides a comprehensive analysis of the energy, water, and gas consumption, as well as the environmental impact and green energy production for the selected factory, ${selectedFactory.name}, during the period from ${startDate.toLocaleDateString()} to ${endDate.toLocaleDateString()}.`;
    let splitSummaryIntro = pdf.splitTextToSize(summaryIntro, pageWidth - 2 * margin);
    pdf.text(splitSummaryIntro, margin, yOffset);
    yOffset += (splitSummaryIntro.length * 6) + 10;

    // Conditional descriptions for overall metrics
    let financialCostDescription = '';
    if (totalFinancialCostWithPenalty > 10000) financialCostDescription = 'a substantial financial outlay';
    else if (totalFinancialCostWithPenalty > 1000) financialCostDescription = 'a notable financial commitment';
    else financialCostDescription = 'a manageable financial impact';

    let carbonFootprintDescription = '';
    if (totalCarbonFootprint > 5000) carbonFootprintDescription = 'a significant environmental footprint';
    else if (totalCarbonFootprint > 500) carbonFootprintDescription = 'a moderate environmental impact';
    else carbonFootprintDescription = 'a relatively low environmental impact';

    const summaryConclusion = `Overall, the factory incurred ${financialCostDescription} of TND ${totalFinancialCostWithPenalty.toFixed(3)} and generated ${carbonFootprintDescription} of ${totalCarbonFootprint.toFixed(2)} kg CO₂e. The integration of green energy sources contributed significantly to offsetting grid reliance.`;
    let splitSummaryConclusion = pdf.splitTextToSize(summaryConclusion, pageWidth - 2 * margin);
    pdf.text(splitSummaryConclusion, margin, yOffset);
    yOffset += (splitSummaryConclusion.length * 6) + 15;


    // --- Section: Detailed Consumption Analysis ---
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(16);
    pdf.text('2. Detailed Consumption Analysis', margin, yOffset);
    yOffset += 8;

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(11);

    // Electricity
    let electricityConsumptionDesc = '';
    if (totalActiveEnergyKwh > 5000) electricityConsumptionDesc = 'high';
    else if (totalActiveEnergyKwh > 1000) electricityConsumptionDesc = 'moderate';
    else electricityConsumptionDesc = 'low';

    let powerFactorStatus = '';
    if (powerFactor >= 0.95) powerFactorStatus = 'excellent';
    else if (powerFactor >= 0.9) powerFactorStatus = 'good';
    else if (powerFactor >= 0.8) powerFactorStatus = 'acceptable, but with potential for improvement';
    else powerFactorStatus = 'poor, requiring immediate attention';

    pdf.text(`• Electricity: The factory consumed a ${electricityConsumptionDesc} total of ${totalActiveEnergyKwh.toFixed(2)} kWh of active energy and ${totalReactiveEnergyKvarh.toFixed(2)} kVARh of reactive energy. The calculated power factor is ${powerFactor.toFixed(3)}, which is considered ${powerFactorStatus}. This resulted in an estimated cost of TND ${electricityCostWithPenalty.toFixed(3)} (including penalties) and a carbon footprint of ${electricityCarbonFootprint.toFixed(2)} kg CO₂e.`, margin, yOffset);
    yOffset += 25; // Adjust line height for multi-line text

    // Water
    let waterConsumptionDesc = '';
    if (totalWaterLiters > 10000) waterConsumptionDesc = 'significant';
    else if (totalWaterLiters > 1000) waterConsumptionDesc = 'noticeable';
    else waterConsumptionDesc = 'minimal';

    pdf.text(`• Water: A ${waterConsumptionDesc} volume of ${totalWaterLiters.toFixed(2)} L (${totalWaterM3.toFixed(2)} m³) of water was consumed, leading to an estimated cost of TND ${waterCost.toFixed(3)} and a carbon footprint of ${waterCarbonFootprint.toFixed(2)} kg CO₂e.`, margin, yOffset);
    yOffset += 15;

    // Gas
    let gasConsumptionDesc = '';
    if (totalGasNm3 > 500) gasConsumptionDesc = 'considerable';
    else if (totalGasNm3 > 100) gasConsumptionDesc = 'moderate';
    else gasConsumptionDesc = 'low';

    pdf.text(`• Natural Gas: The natural gas consumption stood at ${totalGasNm3.toFixed(2)} Nm³, with an associated cost of TND ${gasCost.toFixed(3)} and a carbon footprint of ${gasCarbonFootprint.toFixed(2)} kg CO₂e.`, margin, yOffset);
    yOffset += 15;

    // Green Energy Production
    let greenEnergyProductionDesc = '';
    if (totalGreenEnergyKwh > 1000) greenEnergyProductionDesc = 'substantial';
    else if (totalGreenEnergyKwh > 100) greenEnergyProductionDesc = 'moderate';
    else greenEnergyProductionDesc = 'limited';

    pdf.text(`• Green Energy: The factory generated a ${greenEnergyProductionDesc} ${totalGreenEnergyKwh.toFixed(2)} kWh of green energy, contributing to potential savings of TND ${calculateElectricityCost(totalGreenEnergyKwh, 0, false).toFixed(3)} and offsetting ${calculateElectricityCarbonFootprint(totalGreenEnergyKwh).toFixed(2)} kg CO₂e.`, margin, yOffset);
    yOffset += 20;

    // --- Section: Visualizations ---
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(16);
    pdf.text('3. Key Visualizations', margin, yOffset);
    yOffset += 8;

    const chartElements = [
      { id: 'bill-distribution-chart', title: 'Total Bill Distribution' },
      { id: 'carbon-footprint-chart', title: 'Carbon Footprint Distribution' },
      { id: 'green-coverage-chart', title: 'Electricity Coverage by Green Power' }
    ];

    for (const chartInfo of chartElements) {
      const chartElement = document.getElementById(chartInfo.id);
      if (chartElement) {
        const chartHeightPdf = 90; 
        const chartWidthPdf = 150; 
        const xPos = (pageWidth - chartWidthPdf) / 2; 

        // Check if there's enough space for the chart and its title
        if (yOffset + chartHeightPdf + 20 > pdf.internal.pageSize.getHeight() - margin) {
          pdf.addPage();
          yOffset = margin; // Reset Y offset for new page, respecting top margin
        }

        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(12);
        pdf.text(chartInfo.title, margin, yOffset);
        yOffset += 5; 

        try {
          const canvas = await html2canvas(chartElement, {
            scale: 2, // Higher scale for better image quality
            useCORS: true,
            backgroundColor: '#1f2937', // Match background of the div
          });
          const imgData = canvas.toDataURL('image/png');
          const imgHeightCalculated = (canvas.height * chartWidthPdf) / canvas.width; 

          pdf.addImage(imgData, 'PNG', xPos, yOffset, chartWidthPdf, imgHeightCalculated);
          yOffset += imgHeightCalculated + 10; 
        } catch (error) {
          console.error(`Error capturing chart ${chartInfo.id}:`, error);
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(10);
          pdf.text(`[Error: Could not render chart: ${chartInfo.title}]`, margin, yOffset);
          yOffset += 10;
        }
      }
    }

    // --- Section: Recommendations (Placeholder for future expansion) ---
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(16);
    pdf.text('4. Recommendations', margin, yOffset);
    yOffset += 8;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(11);
    const recommendationsText = `Based on the analysis, here are some general recommendations:
    • Continue monitoring energy consumption patterns to identify further optimization opportunities.
    • Evaluate the power factor to ensure it remains within optimal ranges to avoid penalties.
    • Explore additional green energy initiatives to increase self-sufficiency and reduce carbon footprint.
    • Implement water-saving measures and regular leak detection to minimize water consumption.`;
    let splitRecommendations = pdf.splitTextToSize(recommendationsText, pageWidth - 2 * margin);
    pdf.text(splitRecommendations, margin, yOffset);
    yOffset += (splitRecommendations.length * 6) + 15;


    // Save the PDF
    const currentDateTime = new Date().toLocaleString('en-GB', {
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit'
    }).replace(/[,/:\s]/g, '-');

    pdf.save(`${selectedFactory.name.toLowerCase().replace(/\s/g, '-')}-energy-report_${currentDateTime}.pdf`);

  }, [
    selectedFactory, startDate, endDate,
    totalActiveEnergyKwh, totalReactiveEnergyKvarh, totalWaterLiters, totalGasNm3, totalGreenEnergyKwh,
    electricityCostWithPenalty, electricityCostWithoutPenalty, electricityCarbonFootprint,
    gasCost, gasCarbonFootprint, waterCost, waterCarbonFootprint,
    powerFactor, totalFinancialCostWithPenalty, totalFinancialCostWithoutPenalty, totalCarbonFootprint,
    billData, carbonFootprintData, greenCoverageData
  ]);


  if (isLoadingData || !selectedFactoryId || !selectedFactory) {
    return (
      <div className="flex justify-center items-items h-full text-white text-xl">
        Loading analysis data...
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6 bg-gray-900 min-h-screen text-white">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-white">Factory Analysis Overview</h2>

        {/* Export Button */}
        <button
          onClick={handleExportReport}
          className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-lg shadow-md transition duration-200"
        >
          Export Comprehensive Report
        </button>
      </div>

      {/* Factory Selection Cards - MOVED OUTSIDE report-content */}
      <div className="flex space-x-4 overflow-x-auto pb-2">
        {liveFactories.map(factory => (
          <div
            key={factory.id}
            onClick={() => setSelectedFactoryId(factory.id)}
            className={`min-w-[220px] h-40 rounded-xl cursor-pointer relative transition ${
              selectedFactory.id === factory.id ? 'ring-2 ring-cyan-500' : 'opacity-70 hover:opacity-100'
            }`}
            style={{
              backgroundImage: `url('https://placehold.co/220x160/4CAF50/ffffff?text=${factory.id}')`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }}
          >
            <div className="absolute inset-0 bg-black/50 flex items-end p-3 text-white font-semibold text-lg">
              {factory.name}
            </div>
          </div>
        ))}
      </div>


      {/* This div now wraps the entire reportable content */}
      <div id="report-content" className="space-y-6">

        {/* Date Range Filter */}
        <div className="bg-gray-800 rounded-xl p-4 shadow flex flex-col md:flex-row items-center justify-between gap-4">
          <h3 className="text-lg font-semibold text-gray-200">Analysis Period:</h3>
          <div className="flex items-center gap-2">
            <label htmlFor="startDate" className="text-gray-400">From:</label>
            <input
              type="date"
              id="startDate"
              value={startDate.toISOString().split('T')[0]}
              onChange={(e) => setStartDate(new Date(e.target.value))}
              className="bg-gray-700 text-white p-2 rounded-md focus:ring-2 focus:ring-cyan-500"
            />
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="endDate" className="text-gray-400">To:</label>
            <input
              type="date"
              id="endDate"
              value={endDate.toISOString().split('T')[0]}
              onChange={(e) => setEndDate(new Date(e.target.value))}
              className="bg-gray-700 text-white p-2 rounded-md focus:ring-2 focus:ring-cyan-500"
            />
          </div>
        </div>

        {/* Analysis Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {/* Active Energy */}
          <AnalysisCard
            title="Total Active Energy Consumption"
            value={`${totalActiveEnergyKwh.toFixed(2)} kWh`}
            subValues={[
              { label: 'Cost (with PF penalty)', value: `TND ${electricityCostWithPenalty.toFixed(3)}`, colorClass: 'text-green-400' },
              { label: 'Cost (without PF penalty)', value: `TND ${electricityCostWithoutPenalty.toFixed(3)}`, colorClass: 'text-yellow-400' },
              { label: 'CO₂e', value: `${electricityCarbonFootprint.toFixed(2)} kg`, colorClass: 'text-red-400' },
              { label: 'Power Factor', value: powerFactor.toFixed(3), colorClass: powerFactor < 0.9 ? 'text-red-300' : 'text-green-300' },
            ]}
          />

          {/* Reactive Energy */}
          <AnalysisCard
            title="Total Reactive Energy Consumption"
            value={`${totalReactiveEnergyKvarh.toFixed(2)} kVARh`}
            subValues={[
              { label: 'Indirect Impact', value: `Contributes to Power Factor` },
              { label: 'Note', value: `May incur penalties if PF is low` },
            ]}
          />

          {/* Water Consumption */}
          <AnalysisCard
            title="Total Water Consumption"
            value={`${totalWaterLiters.toFixed(2)} L (${totalWaterM3.toFixed(2)} m³)`}
            subValues={[
              { label: 'Cost', value: `TND ${waterCost.toFixed(3)}`, colorClass: 'text-green-400' },
              { label: 'CO₂e', value: `${waterCarbonFootprint.toFixed(2)} kg`, colorClass: 'text-red-400' },
            ]}
          />

          {/* Gas Consumption */}
          <AnalysisCard
            title="Total Gas Consumption"
            value={`${totalGasNm3.toFixed(2)} Nm³`}
            subValues={[
              { label: 'Cost', value: `TND ${gasCost.toFixed(3)}`, colorClass: 'text-green-400' },
              { label: 'CO₂e', value: `${gasCarbonFootprint.toFixed(2)} kg`, colorClass: 'text-red-400' },
            ]}
          />

          {/* Green Energy Production */}
          <AnalysisCard
            title="Total Green Energy Production"
            value={`${totalGreenEnergyKwh.toFixed(2)} kWh`}
            subValues={[
              { label: 'Potential Savings', value: `TND ${calculateElectricityCost(totalGreenEnergyKwh, 0, false).toFixed(3)}`, colorClass: 'text-green-400' },
              { label: 'CO₂e Offset', value: `${calculateElectricityCarbonFootprint(totalGreenEnergyKwh).toFixed(2)} kg`, colorClass: 'text-blue-300' },
            ]}
          />
        </div>

        {/* Overall Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
          <AnalysisCard
            title="Overall Estimated Financial Cost"
            value={`TND ${totalFinancialCostWithPenalty.toFixed(3)}`}
            subValues={[
              { label: 'Includes Power Factor Penalties', value: '' },
              { label: 'Cost without PF penalty', value: `TND ${totalFinancialCostWithoutPenalty.toFixed(3)}`, colorClass: 'text-yellow-300' },
            ]}
          />
          <AnalysisCard
            title="Overall Estimated Carbon Footprint"
            value={`${totalCarbonFootprint.toFixed(2)} kg CO₂e`}
            subValues={[
              { label: 'Excludes Reactive Energy Direct Impact', value: '' },
            ]}
          />
        </div>

        {/* --- Pie Charts Section --- */}
        <div className="mt-8">
          <h3 className="text-xl font-semibold mb-4">Visual Analysis</h3>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

            {/* 1. Bill Distribution Pie Chart */}
            <div id="bill-distribution-chart" className="bg-gray-800 rounded-xl p-4 shadow flex flex-col items-center">
              <h4 className="text-lg font-semibold mb-4">Total Bill Distribution</h4>
              {billData.length > 0 && totalFinancialCostWithPenalty > 0 ? (
                <ResponsiveContainer width="100%" height={350}>
                  <PieChart margin={{ top: 60, right: 60, bottom: 60, left: 60 }}>
                    <Pie
                      data={billData}
                      cx="50%"
                      cy="50%"
                      outerRadius={70}
                      fill="#8884d8"
                      dataKey="value"
                      label={({ percent }) => {
                        const value = ((percent ?? 0) * 100);
                        return value > 0.1 ? `${value.toFixed(1)}%` : '';
                      }}
                    >
                      {billData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={BILL_COLORS[index % BILL_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value: number, name: string) => [`TND ${value.toFixed(3)}`, name]} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-gray-400">No bill data for selected period.</p>
              )}
            </div>

            {/* 2. Carbon Footprint Pie Chart */}
            <div id="carbon-footprint-chart" className="bg-gray-800 rounded-xl p-4 shadow flex flex-col items-center">
              <h4 className="text-lg font-semibold mb-4">Carbon Footprint Distribution</h4>
              {carbonFootprintData.length > 0 && totalCarbonFootprint > 0 ? (
                <ResponsiveContainer width="100%" height={350}>
                  <PieChart margin={{ top: 60, right: 60, bottom: 60, left: 60 }}>
                    <Pie
                      data={carbonFootprintData}
                      cx="50%"
                      cy="50%"
                      outerRadius={70}
                      fill="#82ca9d"
                      dataKey="value"
                      label={({ percent }) => {
                        const value = ((percent ?? 0) * 100);
                        return value > 0.1 ? `${value.toFixed(1)}%` : '';
                      }}
                    >
                      {carbonFootprintData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={CARBON_COLORS[index % CARBON_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value: number, name: string) => [`${value.toFixed(2)} kg CO₂e`, name]} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-gray-400">No carbon footprint data for selected period.</p>
              )}
            </div>

            {/* 3. Green Energy Coverage Pie Chart */}
            <div id="green-coverage-chart" className="bg-gray-800 rounded-xl p-4 shadow flex flex-col items-center">
              <h4 className="text-lg font-semibold mb-4">Electricity Coverage by Green Power</h4>
              {greenCoverageData.length > 0 && totalActiveEnergyKwh > 0 ? (
                <ResponsiveContainer width="100%" height={350}>
                  <PieChart margin={{ top: 60, right: 60, bottom: 60, left: 60 }}>
                    <Pie
                      data={greenCoverageData}
                      cx="50%"
                      cy="50%"
                      outerRadius={70}
                      fill="#ffc658"
                      dataKey="value"
                      label={({ percent }) => {
                        const value = ((percent ?? 0) * 100);
                        return value > 0.1 ? `${value.toFixed(1)}%` : '';
                      }}
                    >
                      {greenCoverageData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={GREEN_COVERAGE_COLORS[index % GREEN_COVERAGE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value: number, name: string) => [`${value.toFixed(2)} kWh`, name]} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-gray-400">No electricity consumption to cover.</p>
              )}
            </div>

          </div>
        </div>
      </div> 
    </div>
  );
}
