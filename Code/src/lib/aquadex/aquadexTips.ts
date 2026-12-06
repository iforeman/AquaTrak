export const KINGDOM_TIPS: Record<string, string> = {
  all:
    "Every species in the Aquadex in one list: fish, aquarium plants, freshwater invertebrates (shrimp, snails, crabs, crayfish), marine invertebrates (corals, anemones, sea squirts, nudibranchs) and every species added with Add to Aquadex or Import.\n\nThe search box and the filters on the left (water type, care level, temperament, Fits my water) still narrow the list. Click any card to open its page.",
  fish:
    "Only fish: tetras, barbs, rasboras, danios, cichlids, catfish and corydoras, plecos, loaches, livebearers, killifish, gouramis, bettas, rainbowfish and oddballs, including any fish you added.\n\nEach page shows the water it needs (pH, temperature, GH and KH), adult size, minimum tank, group size, temperament, diet and care level, and lets you add it to an aquarium.",
  plant:
    "Only aquarium plants: carpets and foreground plants, stem plants, rosettes, epiphytes (ferns, Anubias, mosses), floating plants and bulbs, including any plants you added.\n\nEach page shows placement (foreground to background, floating), light, CO₂ need, growth rate, height, and the temperature and pH it grows in.",
  invertebrate:
    "Only invertebrates: shrimp (Neocaridina, Caridina, Amano), snails (nerites, mystery, rabbit, ramshorn), crabs, crayfish and prawns, and marine invertebrates (corals, anemones, sea squirts, nudibranchs), including any you added.\n\nFreshwater ones show GH and KH (shrimp and snails are sensitive to both); seawater ones show specific gravity instead.",
};

export const ADD_TO_AQUADEX_TIP =
  "Add a species that isn't in the Aquadex yet: pick Fish, Invertebrate or Plant, then its names, family and origin, water ranges (pH, temperature, GH, and TDS for invertebrates), size, care details, notes and a photo.\n\nIt is saved on this device and is then part of the Aquadex like every other species: listed, searched, added to aquariums and checked for compatibility. A name already in the Aquadex is refused: open that species and use Edit instead.";

export const EXPORT_TIP =
  "Saves species as one .zip file, aquatrak-aquadex-<date>.zip, in your Downloads folder. Choose the whole Aquadex, the species in the list now (after your search and filters), or species you tick. Your edits are included.\n\nInside: aquadex.json (every value of every species, read by Import), species.csv (one row per species for Excel or Numbers: UTF-8, comma separated), images/<species>/ with each species' pictures (the first is its portrait; WebP, JPEG or PNG), and README.txt describing every column.\n\nUnits: cm, °C, GH and KH in °dH, litres, TDS in ppm. Blank means not known; lists are separated by ;. The whole Aquadex with pictures is about 110 MB; untick pictures for a small file.";

export const IMPORT_TIP =
  "Adds or updates species from a file. Pick one of:\n• an Aquadex .zip made by Export (best: values and pictures come in together),\n• its aquadex.json,\n• a .csv from a spreadsheet (comma, semicolon or tab separated, first row = column names), with its pictures picked at the same time or zipped together with it,\n• an older My species .json file.\n\nNext you match the file's columns to the Aquadex fields (most match by themselves) and see a preview. Each row needs a common name. A row whose common or scientific name is already in the Aquadex updates that species (blank cells change nothing); any other row adds a new species.\n\nPictures: JPEG, PNG or WebP, named in a Pictures column (file names separated by ;, the first is the portrait), or in a folder images/<species-name>/, or named after the species (neon-tetra.jpg, neon-tetra-2.jpg). Temperatures in °C unless you pick °F; GH and KH in °dH.";

export const MAPPING_TIP =
  "Each Aquadex field on the left takes its value from the file column you pick. Columns with the same or a usual name (e.g. \"pH min\", \"Min pH\", \"ph_low\") are matched already; check them against the First row column.\n\nPick (not imported) to leave a field out. Common name is required. Kind reads fish, invertebrate or plant (shrimp, snail, crab, coral count as invertebrate); a blank kind uses \"Kind when blank\". Care level reads Beginner to Expert, or Easy / Moderate / Difficult. CO₂ reads yes or no. Numbers may use a decimal comma.";
