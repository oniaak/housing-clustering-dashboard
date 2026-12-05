
/* =========================================
   HOUSING CLUSTERING DASHBOARD
   Source: housing_clustered.csv
========================================= */

const CLUSTERS = ["1", "2", "3", "4", "5"];

const COLORS = {
    "1": "#2563eb",
    "2": "#e67e22",
    "3": "#16a34a",
    "4": "#9333ea",
    "5": "#dc2626"
};

const REGION_ORDER = [
    "Northeast",
    "Midwest",
    "South",
    "West"
];

let charts = [];


// =========================================
// CSV PARSER
// Supports comma, semicolon, or tab separators
// =========================================

function parseCSV(text) {

    const firstLine = text.split(/\r?\n/)[0] || "";

    const candidates = [",", ";", "\t"];

    const delimiter = candidates.reduce((best, current) =>
        firstLine.split(current).length >
        firstLine.split(best).length
            ? current
            : best
    , ",");

    const rows = [];

    let row = [];
    let value = "";
    let insideQuotes = false;

    for (let i = 0; i < text.length; i++) {

        const char = text[i];
        const next = text[i + 1];

        if (char === '"' && insideQuotes && next === '"') {
            value += '"';
            i++;
        }

        else if (char === '"') {
            insideQuotes = !insideQuotes;
        }

        else if (char === delimiter && !insideQuotes) {
            row.push(value);
            value = "";
        }

        else if (
            (char === "\n" || char === "\r") &&
            !insideQuotes
        ) {

            if (char === "\r" && next === "\n") {
                i++;
            }

            row.push(value);

            if (row.some(cell => cell.trim() !== "")) {
                rows.push(row);
            }

            row = [];
            value = "";
        }

        else {
            value += char;
        }
    }

    row.push(value);

    if (row.some(cell => cell.trim() !== "")) {
        rows.push(row);
    }

    if (rows.length < 2) {
        throw new Error("CSV tidak memiliki cukup data.");
    }

    const headers = rows[0].map(header =>
        header.trim().replace(/^\uFEFF/, "")
    );

    return rows.slice(1).map(values => {

        const item = {};

        headers.forEach((header, index) => {
            item[header] = (values[index] ?? "").trim();
        });

        return item;
    });
}


// =========================================
// HELPER FUNCTIONS
// =========================================

function numberValue(value) {

    if (value === null || value === undefined || value === "") {
        return NaN;
    }

    return Number(String(value).replace(/,/g, ""));
}


function clusterValue(value) {

    const match = String(value ?? "").match(/\d+/);

    return match ? match[0] : "";
}


function average(values) {

    const valid = values.filter(Number.isFinite);

    if (valid.length === 0) return null;

    return valid.reduce((sum, value) => sum + value, 0)
        / valid.length;
}


function formatNumber(value) {

    if (value === null || !Number.isFinite(value)) {
        return "N/A";
    }

    return value.toLocaleString("en-US", {
        maximumFractionDigits: 2
    });
}


function escapeHTML(value) {

    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}


function showTableMessage(id, message, columns) {

    document.getElementById(id).innerHTML =
        `<tr><td colspan="${columns}">${escapeHTML(message)}</td></tr>`;
}


function sortPeriods(periods) {

    return periods.sort((a, b) => {

        const yearA = Number(String(a).match(/\d{4}/)?.[0]);
        const yearB = Number(String(b).match(/\d{4}/)?.[0]);

        if (Number.isFinite(yearA) && Number.isFinite(yearB)) {
            return yearA - yearB;
        }

        return String(a).localeCompare(String(b));
    });
}


// =========================================
// LOAD DATA
// =========================================

async function loadHousingData() {

    const status = document.getElementById("dataStatus");

    try {

        status.textContent = "Loading original dataset...";

        const response = await fetch("data/housing_clustered.csv");

        if (!response.ok) {
            throw new Error("CSV tidak ditemukan.");
        }

        const csvText = await response.text();

        const data = parseCSV(csvText);

        const required = [
            "Obs_ID",
            "Year",
            "Region",
            "Housing_Permits",
            "Housing_Starts",
            "Cluster_BIC5",
            "Decade"
        ];

        const headers = Object.keys(data[0]);

        const missing = required.filter(
            column => !headers.includes(column)
        );

        if (missing.length > 0) {
            throw new Error(
                "Kolom tidak ditemukan: " + missing.join(", ")
            );
        }

        const validData = data.filter(row => {

            return (
                Number.isFinite(numberValue(row.Year)) &&
                Number.isFinite(numberValue(row.Housing_Permits)) &&
                Number.isFinite(numberValue(row.Housing_Starts)) &&
                clusterValue(row.Cluster_BIC5) !== "" &&
                String(row.Region).trim() !== "" &&
                String(row.Decade).trim() !== ""
            );

        });

        if (validData.length === 0) {
            throw new Error("Tidak ada observasi valid.");
        }

        console.log("Dataset loaded:", validData.length);
        console.log("Dataset columns:", headers);

        updateOverview(validData);

        createScatterChart(validData);
        createDistributionChart(validData);
        createProfileChart(validData);
        createRegionChart(validData);
        createDecadeChart(validData);

        createClusterTable(validData);
        createRegionTable(validData);
        createDecadeTable(validData);
        createResearchInterpretation(validData);

        const clusterTotal = validData.filter(row =>
            CLUSTERS.includes(clusterValue(row.Cluster_BIC5))
        ).length;

        status.textContent =
            `Dataset loaded successfully: ${validData.length} valid observations. ` +
            `${clusterTotal} observations have cluster labels 1–5.`;

        console.log("All dashboard sections created.");

    }

    catch (error) {

        console.error(error);

        status.textContent = "Error: " + error.message;

    }
}


// =========================================
// OVERVIEW
// =========================================

function updateOverview(data) {

    const years = data.map(row => numberValue(row.Year));

    const regions = [...new Set(
        data.map(row => String(row.Region).trim())
    )];

    const clusters = [...new Set(
        data.map(row => clusterValue(row.Cluster_BIC5))
    )].filter(value => CLUSTERS.includes(value));

    document.getElementById("totalObservations").textContent =
        data.length.toLocaleString("en-US");

    document.getElementById("studyPeriod").textContent =
        `${Math.min(...years)}–${Math.max(...years)}`;

    document.getElementById("totalRegions").textContent =
        regions.length;

    document.getElementById("totalClusters").textContent =
        clusters.length;
}


// =========================================
// CHART HELPER
// =========================================

function registerChart(chart) {
    charts.push(chart);
    return chart;
}


// =========================================
// 1. SCATTER PLOT
// =========================================

function createScatterChart(data) {

    const datasets = CLUSTERS.map(cluster => {

        const points = data
            .filter(row =>
                clusterValue(row.Cluster_BIC5) === cluster
            )
            .map(row => ({
                x: numberValue(row.Housing_Permits),
                y: numberValue(row.Housing_Starts)
            }))
            .filter(point =>
                Number.isFinite(point.x) &&
                Number.isFinite(point.y)
            );

        return {
            label: "Cluster " + cluster,
            data: points,
            backgroundColor: COLORS[cluster],
            pointRadius: 4,
            pointHoverRadius: 7
        };
    });

    const canvas = document.getElementById("clusterChart");

    registerChart(new Chart(canvas, {
        type: "scatter",

        data: { datasets },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            plugins: {
                title: {
                    display: true,
                    text: "Housing Permits vs Housing Starts"
                },

                legend: {
                    position: "bottom"
                }
            },

            scales: {
                x: {
                    title: {
                        display: true,
                        text: "Housing Permits"
                    }
                },

                y: {
                    title: {
                        display: true,
                        text: "Housing Starts"
                    }
                }
            }
        }
    }));
}


// =========================================
// 2. CLUSTER DISTRIBUTION
// =========================================

function getClusterCounts(data) {

    return CLUSTERS.map(cluster =>

        data.filter(row =>
            clusterValue(row.Cluster_BIC5) === cluster
        ).length

    );
}


function createDistributionChart(data) {

    const counts = getClusterCounts(data);

    registerChart(new Chart(
        document.getElementById("distributionChart"),
        {
            type: "bar",

            data: {
                labels: CLUSTERS.map(c => "Cluster " + c),

                datasets: [{
                    label: "Observations",
                    data: counts,
                    backgroundColor: CLUSTERS.map(c => COLORS[c]),
                    borderRadius: 7
                }]
            },

            options: {
                responsive: true,
                maintainAspectRatio: false,

                plugins: {
                    title: {
                        display: true,
                        text: "Number of Observations per Cluster"
                    },
                    legend: {
                        display: false
                    }
                },

                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            precision: 0
                        },
                        title: {
                            display: true,
                            text: "Number of Observations"
                        }
                    }
                }
            }
        }
    ));
}


// =========================================
// 3. CLUSTER PROFILE
// =========================================

function getClusterProfiles(data) {

    return CLUSTERS.map(cluster => {

        const group = data.filter(row =>
            clusterValue(row.Cluster_BIC5) === cluster
        );

        return {
            cluster,
            count: group.length,

            permits: average(group.map(row =>
                numberValue(row.Housing_Permits)
            )),

            starts: average(group.map(row =>
                numberValue(row.Housing_Starts)
            ))
        };
    });
}


function createProfileChart(data) {

    const profiles = getClusterProfiles(data);

    registerChart(new Chart(
        document.getElementById("profileChart"),
        {
            type: "bar",

            data: {
                labels: profiles.map(
                    p => "Cluster " + p.cluster
                ),

                datasets: [
                    {
                        label: "Average Housing Permits",
                        data: profiles.map(p => p.permits),
                        backgroundColor: "#2563eb"
                    },
                    {
                        label: "Average Housing Starts",
                        data: profiles.map(p => p.starts),
                        backgroundColor: "#16a34a"
                    }
                ]
            },

            options: {
                responsive: true,
                maintainAspectRatio: false,

                plugins: {
                    title: {
                        display: true,
                        text: "Average Housing Indicators by Cluster"
                    },
                    legend: {
                        position: "bottom"
                    }
                },

                scales: {
                    y: {
                        beginAtZero: true,
                        title: {
                            display: true,
                            text: "Average Value"
                        }
                    }
                }
            }
        }
    ));
}


function interpretProfile(profile, allProfiles) {

    if (profile.count === 0) {
        return "No observations assigned to this cluster.";
    }

    const valid = allProfiles.filter(p => p.count > 0);

    const highestPermits = Math.max(...valid.map(p => p.permits ?? -Infinity));
    const lowestPermits = Math.min(...valid.map(p => p.permits ?? Infinity));

    const highestStarts = Math.max(...valid.map(p => p.starts ?? -Infinity));
    const lowestStarts = Math.min(...valid.map(p => p.starts ?? Infinity));

    const parts = [];

    if (profile.permits === highestPermits) {
        parts.push("highest average Housing Permits");
    } else if (profile.permits === lowestPermits) {
        parts.push("lowest average Housing Permits");
    }

    if (profile.starts === highestStarts) {
        parts.push("highest average Housing Starts");
    } else if (profile.starts === lowestStarts) {
        parts.push("lowest average Housing Starts");
    }

    if (parts.length === 0) {
        return "Intermediate profile relative to the other clusters.";
    }

    return "This cluster has the " + parts.join(" and ") + ".";
}


function createClusterTable(data) {

    const profiles = getClusterProfiles(data);

    const body = document.getElementById("clusterTable");

    body.innerHTML = profiles.map(profile => `

        <tr>
            <td><strong>Cluster ${profile.cluster}</strong></td>

            <td>${profile.count}</td>

            <td>${formatNumber(profile.permits)}</td>

            <td>${formatNumber(profile.starts)}</td>

            <td>${escapeHTML(
                interpretProfile(profile, profiles)
            )}</td>
        </tr>

    `).join("");
}


// =========================================
// 4. REGIONAL ANALYSIS
// =========================================

function getRegionGroups(data) {

    return [...new Set(
        data.map(row => String(row.Region).trim())
    )].sort((a, b) => {

        const indexA = REGION_ORDER.indexOf(a);
        const indexB = REGION_ORDER.indexOf(b);

        if (indexA === -1 && indexB === -1) {
            return a.localeCompare(b);
        }

        if (indexA === -1) return 1;
        if (indexB === -1) return -1;

        return indexA - indexB;
    });
}


function createRegionChart(data) {

    const regions = getRegionGroups(data);

    const datasets = CLUSTERS.map(cluster => ({

        label: "Cluster " + cluster,

        data: regions.map(region =>

            data.filter(row =>
                String(row.Region).trim() === region &&
                clusterValue(row.Cluster_BIC5) === cluster
            ).length

        ),

        backgroundColor: COLORS[cluster]

    }));

    registerChart(new Chart(
        document.getElementById("regionChart"),
        {
            type: "bar",

            data: {
                labels: regions,
                datasets
            },

            options: {
                responsive: true,
                maintainAspectRatio: false,

                plugins: {
                    title: {
                        display: true,
                        text: "Cluster Distribution by Region"
                    },
                    legend: {
                        position: "bottom"
                    }
                },

                scales: {
                    x: {
                        stacked: true,
                        title: {
                            display: true,
                            text: "U.S. Region"
                        }
                    },

                    y: {
                        stacked: true,
                        beginAtZero: true,
                        ticks: {
                            precision: 0
                        },
                        title: {
                            display: true,
                            text: "Number of Observations"
                        }
                    }
                }
            }
        }
    ));
}


function createRegionTable(data) {

    const regions = getRegionGroups(data);

    const body = document.getElementById("regionTable");

    body.innerHTML = regions.map(region => {

        const group = data.filter(row =>
            String(row.Region).trim() === region
        );

        const counts = CLUSTERS.map(cluster => ({
            cluster,
            count: group.filter(row =>
                clusterValue(row.Cluster_BIC5) === cluster
            ).length
        }));

        const sorted = [...counts].sort(
            (a, b) => b.count - a.count
        );

        const top = sorted[0];

        return `
            <tr>
                <td><strong>${escapeHTML(region)}</strong></td>
                <td>${group.length}</td>
                <td>Cluster ${top.cluster}</td>
                <td>${top.count}</td>
            </tr>
        `;

    }).join("");
}


// =========================================
// 5. DECADE ANALYSIS
// =========================================

function getDecadeGroups(data) {

    return sortPeriods([...new Set(
        data.map(row => String(row.Decade).trim())
    )]);
}


function createDecadeChart(data) {

    const periods = getDecadeGroups(data);

    const datasets = CLUSTERS.map(cluster => ({

        label: "Cluster " + cluster,

        data: periods.map(period =>

            data.filter(row =>
                String(row.Decade).trim() === period &&
                clusterValue(row.Cluster_BIC5) === cluster
            ).length

        ),

        backgroundColor: COLORS[cluster]

    }));

    registerChart(new Chart(
        document.getElementById("decadeChart"),
        {
            type: "bar",

            data: {
                labels: periods,
                datasets
            },

            options: {
                responsive: true,
                maintainAspectRatio: false,

                plugins: {
                    title: {
                        display: true,
                        text: "Cluster Distribution Across Decades"
                    },
                    legend: {
                        position: "bottom"
                    }
                },

                scales: {
                    x: {
                        stacked: true,
                        title: {
                            display: true,
                            text: "Historical Period"
                        }
                    },

                    y: {
                        stacked: true,
                        beginAtZero: true,
                        ticks: {
                            precision: 0
                        },
                        title: {
                            display: true,
                            text: "Number of Observations"
                        }
                    }
                }
            }
        }
    ));
}


function createDecadeTable(data) {

    const periods = getDecadeGroups(data);

    const body = document.getElementById("decadeTable");

    body.innerHTML = periods.map(period => {

        const group = data.filter(row =>
            String(row.Decade).trim() === period
        );

        const counts = CLUSTERS.map(cluster => ({
            cluster,
            count: group.filter(row =>
                clusterValue(row.Cluster_BIC5) === cluster
            ).length
        }));

        const sorted = [...counts].sort(
            (a, b) => b.count - a.count
        );

        const top = sorted[0];

        return `
            <tr>
                <td><strong>${escapeHTML(period)}</strong></td>
                <td>${group.length}</td>
                <td>Cluster ${top.cluster}</td>
                <td>${top.count}</td>
            </tr>
        `;

    }).join("");
}


// =========================================
// 6. RESEARCH INTERPRETATION
// =========================================

function createResearchInterpretation(data) {

    const profiles = getClusterProfiles(data)
        .filter(profile => profile.count > 0);

    const total = data.length;

    const largest = [...profiles].sort(
        (a, b) => b.count - a.count
    )[0];

    const smallest = [...profiles].sort(
        (a, b) => a.count - b.count
    )[0];

    const highestPermits = [...profiles].sort(
        (a, b) => (b.permits ?? -Infinity) - (a.permits ?? -Infinity)
    )[0];

    const highestStarts = [...profiles].sort(
        (a, b) => (b.starts ?? -Infinity) - (a.starts ?? -Infinity)
    )[0];

    const percentage = total > 0
        ? (largest.count / total * 100).toFixed(1)
        : "0.0";

    const content = document.getElementById(
        "researchInterpretation"
    );

    content.innerHTML = `

        <div class="interpretation">

            <strong>1. Largest cluster</strong><br>

            Cluster ${largest.cluster} contains
            ${largest.count} observations,
            representing ${percentage}% of the valid dataset.

            This is the most frequently occurring
            cluster in the dataset.

        </div>

        <div class="interpretation">

            <strong>2. Smallest cluster</strong><br>

            Cluster ${smallest.cluster} contains
            ${smallest.count} observations.

            This is the least frequently occurring
            cluster among the five groups.

        </div>

        <div class="interpretation">

            <strong>3. Highest average Housing Permits</strong><br>

            Cluster ${highestPermits.cluster} has the highest
            average Housing Permits value:
            ${formatNumber(highestPermits.permits)}.

        </div>

        <div class="interpretation">

            <strong>4. Highest average Housing Starts</strong><br>

            Cluster ${highestStarts.cluster} has the highest
            average Housing Starts value:
            ${formatNumber(highestStarts.starts)}.

        </div>

        <p class="note">
            These are descriptive findings calculated from
            the observations. They do not establish causal
            relationships or statistical significance.
        </p>

    `;
}


// =========================================
// START DASHBOARD
// =========================================

loadHousingData();
