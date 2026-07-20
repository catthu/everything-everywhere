import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { Pool } from "pg";

const __dirname = dirname(fileURLToPath(import.meta.url));

// Minimal .env.local loader (avoids a dotenv dependency).
for (const file of [".env.local", ".env"]) {
  try {
    const raw = readFileSync(join(__dirname, "..", file), "utf8");
    for (const line of raw.split("\n")) {
      const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)\s*$/i);
      if (m && !process.env[m[1]]) {
        process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
      }
    }
  } catch {
    /* file optional */
  }
}

export type Seed = {
  t: string; // title
  d: string; // description
  y: number; // year start (negative = BCE / years-before-present)
  e?: number; // year end
  lane: string;
  cat: string;
  lat?: number;
  lng?: number;
  imp?: number; // importance 1-5
  wiki?: string; // English Wikipedia article slug for enrichment (defaults to the title)
  regions?: string[]; // lanes a multi-region (global) event touched — drawn as a ribbon
};

// prettier-ignore
export const EVENTS: Seed[] = [
  // ── Cosmos ──────────────────────────────────────────────
  { t: "The Big Bang", d: "The universe begins expanding from an extremely hot, dense state.", y: -13_800_000_000, lane: "cosmos", cat: "cosmic", imp: 5 },
  { t: "First Stars Ignite", d: "The cosmic dark ages end as the earliest stars begin to shine.", y: -13_400_000_000, lane: "cosmos", cat: "cosmic", imp: 4 },
  { t: "Milky Way Forms", d: "Our galaxy takes shape from merging protogalactic fragments.", y: -13_600_000_000, lane: "cosmos", cat: "cosmic", imp: 3 },
  { t: "Solar System Forms", d: "The Sun and planets condense from a collapsing molecular cloud.", y: -4_600_000_000, lane: "cosmos", cat: "cosmic", imp: 5 },
  { t: "The Moon Forms", d: "A Mars-sized body strikes the young Earth; debris coalesces into the Moon.", y: -4_500_000_000, lane: "cosmos", cat: "cosmic", imp: 4 },
  // The cosmos keeps happening — astronomical events across recorded history:
  { t: "Supernova SN 185", d: "Chinese astronomers record the earliest known supernova.", y: 185, lane: "cosmos", cat: "cosmic", imp: 3 },
  { t: "Crab Nebula Supernova (SN 1054)", d: "A supernova bright enough to see by day is observed across the world.", y: 1054, lane: "cosmos", cat: "cosmic", imp: 4 },
  { t: "Tycho's Supernova (SN 1572)", d: "Tycho Brahe's 'new star' challenges the idea of an unchanging heaven.", y: 1572, lane: "cosmos", cat: "cosmic", imp: 3 },
  { t: "Kepler's Supernova (SN 1604)", d: "The last supernova seen with the naked eye in our galaxy.", y: 1604, lane: "cosmos", cat: "cosmic", imp: 3 },
  { t: "Halley's Comet Predicted", d: "Edmond Halley's comet returns as predicted, confirming Newtonian orbits.", y: 1758, lane: "cosmos", cat: "cosmic", imp: 3 },
  { t: "Tunguska Event", d: "A cosmic airburst flattens 2,000 km² of Siberian forest.", y: 1908, lane: "cosmos", cat: "cosmic", lat: 60.9, lng: 101.9, imp: 3 },
  { t: "Cosmic Microwave Background Found", d: "The afterglow of the Big Bang is discovered, confirming the theory.", y: 1965, lane: "cosmos", cat: "cosmic", imp: 4 },
  { t: "First Exoplanet Discovered", d: "51 Pegasi b — the first planet found orbiting another Sun-like star.", y: 1995, lane: "cosmos", cat: "cosmic", imp: 4 },
  { t: "Chelyabinsk Meteor", d: "A meteor explodes over Russia, injuring over a thousand people.", y: 2013, lane: "cosmos", cat: "cosmic", lat: 55.15, lng: 61.4, imp: 3 },
  { t: "Gravitational Waves Detected", d: "LIGO detects ripples in spacetime from two merging black holes.", y: 2015, lane: "cosmos", cat: "cosmic", imp: 4 },
  { t: "First Image of a Black Hole", d: "The Event Horizon Telescope images the black hole in galaxy M87.", y: 2019, lane: "cosmos", cat: "cosmic", imp: 4 },

  // ── Earth & Life ────────────────────────────────────────
  { t: "Earth Forms", d: "Our planet accretes from the solar nebula.", y: -4_540_000_000, lane: "earth", cat: "nature", imp: 5 },
  { t: "First Life", d: "The earliest single-celled organisms appear in the oceans.", y: -3_800_000_000, lane: "earth", cat: "biology", imp: 5 },
  { t: "Photosynthesis Begins", d: "Cyanobacteria start producing oxygen from sunlight.", y: -3_400_000_000, lane: "earth", cat: "biology", imp: 4 },
  { t: "Great Oxidation Event", d: "Free oxygen floods the atmosphere, reshaping Earth's chemistry.", y: -2_400_000_000, lane: "earth", cat: "nature", imp: 4 },
  { t: "Complex Cells (Eukaryotes)", d: "Cells with nuclei emerge, enabling all later complex life.", y: -1_800_000_000, lane: "earth", cat: "biology", imp: 4 },
  { t: "Multicellular Life", d: "Organisms made of many cooperating cells arise.", y: -1_000_000_000, lane: "earth", cat: "biology", imp: 3 },
  { t: "Cambrian Explosion", d: "Most major animal body plans appear in a burst of evolution.", y: -538_000_000, lane: "earth", cat: "biology", imp: 5 },
  { t: "Plants Colonize Land", d: "The first land plants green the continents.", y: -470_000_000, lane: "earth", cat: "biology", imp: 3 },
  { t: "Permian Mass Extinction", d: "The 'Great Dying' wipes out ~90% of marine species.", y: -252_000_000, lane: "earth", cat: "nature", imp: 4 },
  { t: "Age of Dinosaurs Begins", d: "Dinosaurs rise to dominate terrestrial ecosystems.", y: -230_000_000, lane: "earth", cat: "biology", imp: 4 },
  { t: "First Flowering Plants", d: "Angiosperms evolve and diversify.", y: -130_000_000, lane: "earth", cat: "biology", imp: 3 },
  { t: "Dinosaur Extinction", d: "An asteroid impact ends the reign of non-avian dinosaurs.", y: -66_000_000, lane: "earth", cat: "nature", imp: 5 },
  { t: "First Primates", d: "Early primates emerge after the dinosaurs' fall.", y: -55_000_000, lane: "earth", cat: "biology", imp: 3 },
  { t: "Hominins Diverge", d: "The human lineage splits from that of chimpanzees.", y: -7_000_000, lane: "earth", cat: "biology", imp: 4 },
  { t: "Homo erectus", d: "An upright, tool-using human ancestor spreads across the Old World.", y: -1_900_000, lane: "africa", cat: "biology", lat: -2, lng: 36, imp: 3 },
  { t: "Control of Fire", d: "Early humans learn to make and use fire.", y: -1_000_000, lane: "africa", cat: "science", lat: -1, lng: 36, imp: 4 },
  { t: "Homo sapiens Appears", d: "Anatomically modern humans emerge in Africa.", y: -300_000, lane: "africa", cat: "biology", lat: 31, lng: -8, imp: 5 },
  { t: "Out of Africa", d: "Modern humans migrate out of Africa to populate the world.", y: -70_000, lane: "global", cat: "exploration", imp: 5 },
  { t: "First Australians", d: "Ancestors of Aboriginal peoples reach the Australian continent.", y: -50_000, lane: "seasia", cat: "exploration", lat: -12, lng: 133, imp: 4 },
  { t: "Cave Art at Lascaux", d: "Paleolithic peoples paint the caves of southwestern Europe.", y: -17_000, lane: "europe", cat: "culture", lat: 45, lng: 1.2, imp: 3 },
  { t: "Peopling of the Americas", d: "Humans cross into the Americas and spread southward.", y: -15_000, lane: "americas", cat: "exploration", lat: 60, lng: -150, imp: 4 },

  // ── Neolithic / early civilization ──────────────────────
  { t: "Agricultural Revolution", d: "Farming begins in the Fertile Crescent, enabling settled life.", y: -10_000, lane: "westasia", cat: "science", lat: 33, lng: 44, imp: 5 },
  { t: "Göbekli Tepe", d: "Hunter-gatherers raise the world's oldest known monumental temple.", y: -9500, lane: "westasia", cat: "religion", lat: 37.2, lng: 38.9, imp: 3 },
  { t: "First Cities: Uruk", d: "Sumer builds among the world's first true cities.", y: -3500, lane: "westasia", cat: "politics", lat: 31.3, lng: 45.6, imp: 4 },
  { t: "Cuneiform Writing", d: "Sumerians invent one of the earliest writing systems.", y: -3200, lane: "westasia", cat: "science", lat: 31.3, lng: 45.6, imp: 5 },
  { t: "Egypt Unified", d: "Upper and Lower Egypt unite under the first pharaohs.", y: -3100, lane: "africa", cat: "politics", lat: 26, lng: 32, imp: 4 },
  { t: "Norte Chico Civilization", d: "The oldest known civilization in the Americas flourishes at Caral.", y: -3000, lane: "americas", cat: "politics", lat: -10.9, lng: -77.5, imp: 3 },
  { t: "Austronesian Expansion", d: "Seafarers begin spreading from Taiwan across the Pacific and Indian Oceans.", y: -3000, lane: "seasia", cat: "exploration", lat: 23.7, lng: 121, imp: 3 },
  { t: "Stonehenge Built", d: "Neolithic Britons raise the great stone circle.", y: -2500, lane: "europe", cat: "culture", lat: 51.2, lng: -1.8, imp: 3 },
  { t: "Great Pyramid of Giza", d: "Egypt builds the largest of the pyramids for pharaoh Khufu.", y: -2560, lane: "africa", cat: "culture", lat: 29.98, lng: 31.13, imp: 5 },
  { t: "Indus Valley Civilization", d: "Harappa and Mohenjo-daro thrive with planned cities and drainage.", y: -2600, lane: "southasia", cat: "politics", lat: 27.3, lng: 68.1, imp: 4 },
  { t: "Xia & Chinese Civilization", d: "Early state society develops along the Yellow River.", y: -2070, lane: "eastasia", cat: "politics", lat: 34.8, lng: 113.6, imp: 4 },
  { t: "Minoan Civilization", d: "Europe's first advanced civilization flourishes on Crete.", y: -2000, lane: "europe", cat: "culture", lat: 35.3, lng: 25.2, imp: 3 },
  { t: "Code of Hammurabi", d: "Babylon issues one of the earliest written law codes.", y: -1754, lane: "westasia", cat: "politics", lat: 32.5, lng: 44.4, imp: 4 },
  { t: "Vedic Period", d: "The Vedas are composed; foundations of Hindu tradition are laid.", y: -1500, lane: "southasia", cat: "religion", lat: 29, lng: 77, imp: 3 },
  { t: "Oracle Bone Script", d: "China's Shang dynasty inscribes the earliest Chinese writing.", y: -1200, lane: "eastasia", cat: "science", lat: 36.1, lng: 114.3, imp: 3 },
  { t: "Olmec Civilization", d: "Mesoamerica's 'mother culture' carves colossal heads.", y: -1200, lane: "americas", cat: "culture", lat: 17.9, lng: -94.7, imp: 3 },
  { t: "Kingdom of Kush", d: "A powerful Nubian kingdom rises south of Egypt.", y: -1070, lane: "africa", cat: "politics", lat: 18.5, lng: 31.8, imp: 3 },

  // ── Classical antiquity ─────────────────────────────────
  { t: "Carthage Founded", d: "Phoenician settlers establish a great maritime power in North Africa.", y: -814, lane: "africa", cat: "politics", lat: 36.9, lng: 10.3, imp: 3 },
  { t: "Homer's Epics", d: "The Iliad and Odyssey take shape in the Greek world.", y: -750, lane: "europe", cat: "culture", lat: 39, lng: 26.5, imp: 3 },
  { t: "Buddha", d: "Siddhartha Gautama founds Buddhism in northern India.", y: -563, lane: "southasia", cat: "religion", lat: 27.5, lng: 83.3, imp: 5 },
  { t: "Confucius", d: "The philosopher shapes East Asian ethics and statecraft.", y: -551, lane: "eastasia", cat: "religion", lat: 35.6, lng: 117, imp: 5 },
  { t: "Persian Empire", d: "Cyrus the Great founds the vast Achaemenid Empire.", y: -550, lane: "westasia", cat: "politics", lat: 30.2, lng: 53.2, imp: 4 },
  { t: "Roman Republic Founded", d: "Rome overthrows its kings and establishes a republic.", y: -509, lane: "europe", cat: "politics", lat: 41.9, lng: 12.5, imp: 4 },
  { t: "Athenian Democracy", d: "Athens develops the world's first democracy.", y: -508, lane: "europe", cat: "politics", lat: 37.98, lng: 23.72, imp: 5 },
  { t: "Alexander the Great", d: "Macedonian conquests spread Greek culture across three continents.", y: -336, lane: "europe", cat: "war", lat: 40.6, lng: 22.9, imp: 4 },
  { t: "Maurya Empire & Ashoka", d: "Ashoka unites most of India and champions Buddhism.", y: -268, lane: "southasia", cat: "politics", lat: 25.6, lng: 85.1, imp: 4 },
  { t: "Classic Maya Civilization", d: "Maya city-states flourish with writing, math, and astronomy.", y: -250, e: 900, lane: "americas", cat: "culture", lat: 17.2, lng: -89.6, imp: 4 },
  { t: "Qin Unifies China", d: "The First Emperor unites China and standardizes writing and measures.", y: -221, lane: "eastasia", cat: "politics", lat: 34.4, lng: 109, imp: 5 },
  { t: "Great Wall of China", d: "Existing walls are joined into a vast northern frontier.", y: -214, lane: "eastasia", cat: "culture", lat: 40.4, lng: 116.6, imp: 4 },
  { t: "Han Dynasty", d: "A golden age of Chinese empire, expansion, and the Silk Road.", y: -206, e: 220, lane: "eastasia", cat: "politics", lat: 34.3, lng: 108.9, imp: 4 },
  { t: "Silk Road Opens", d: "Trade routes link China, India, Persia, and Rome.", y: -130, lane: "global", cat: "economy", imp: 4 },
  { t: "Roman Empire", d: "Augustus becomes the first emperor; Rome's imperial age begins.", y: -27, e: 476, lane: "europe", cat: "politics", lat: 41.9, lng: 12.5, imp: 5 },
  { t: "Life of Jesus", d: "The teachings that become Christianity spread in Roman Judea.", y: 30, lane: "westasia", cat: "religion", lat: 31.8, lng: 35.2, imp: 5 },
  { t: "Teotihuacan", d: "One of the largest cities of the ancient world rises in Mexico.", y: 100, lane: "americas", cat: "culture", lat: 19.7, lng: -98.8, imp: 3 },
  { t: "Invention of Paper", d: "Cai Lun refines papermaking in Han China.", y: 105, lane: "eastasia", cat: "science", lat: 34.3, lng: 108.9, imp: 4 },
  { t: "Kingdom of Aksum", d: "An Ethiopian trading empire mints coins and adopts Christianity.", y: 100, lane: "africa", cat: "politics", lat: 14.1, lng: 38.7, imp: 3 },

  // ── Post-classical / medieval ───────────────────────────
  { t: "Gupta Golden Age", d: "India flourishes in science, math (the zero), and art.", y: 320, lane: "southasia", cat: "science", lat: 25.6, lng: 85.1, imp: 4 },
  { t: "Fall of Western Rome", d: "The Western Roman Empire collapses; Europe's early Middle Ages begin.", y: 476, lane: "europe", cat: "politics", lat: 41.9, lng: 12.5, imp: 5 },
  { t: "Rise of Islam", d: "The Prophet Muhammad's teachings unite Arabia and spread rapidly.", y: 610, lane: "westasia", cat: "religion", lat: 21.4, lng: 39.8, imp: 5 },
  { t: "Tang Dynasty", d: "A cosmopolitan golden age of Chinese poetry, trade, and power.", y: 618, lane: "eastasia", cat: "politics", lat: 34.3, lng: 108.9, imp: 4 },
  { t: "Srivijaya Empire", d: "A maritime Buddhist power dominates Southeast Asian trade.", y: 700, lane: "seasia", cat: "politics", lat: -3, lng: 104.8, imp: 3 },
  { t: "Ghana Empire", d: "A West African gold-trading empire rises in the Sahel.", y: 700, lane: "africa", cat: "economy", lat: 15.7, lng: -7.9, imp: 3 },
  { t: "Islamic Golden Age", d: "Baghdad's House of Wisdom advances science, medicine, and math.", y: 830, lane: "westasia", cat: "science", lat: 33.3, lng: 44.4, imp: 5 },
  { t: "Gunpowder Invented", d: "Chinese alchemists discover gunpowder.", y: 850, lane: "eastasia", cat: "science", lat: 34.3, lng: 108.9, imp: 4 },
  { t: "Chola Dynasty", d: "A South Indian empire projects naval power across the Indian Ocean.", y: 850, lane: "southasia", cat: "politics", lat: 10.8, lng: 79.1, imp: 3 },
  { t: "Song Dynasty & Printing", d: "China sees printing, paper money, and an economic revolution.", y: 960, lane: "eastasia", cat: "science", lat: 34.8, lng: 113.6, imp: 4 },
  { t: "Great Zimbabwe", d: "A stone-built city anchors a powerful southern African state.", y: 1100, lane: "africa", cat: "culture", lat: -20.3, lng: 30.9, imp: 3 },
  { t: "Cahokia", d: "North America's largest pre-Columbian city thrives near the Mississippi.", y: 1050, lane: "americas", cat: "politics", lat: 38.7, lng: -90.1, imp: 3 },
  { t: "Norman Conquest of England", d: "William the Conqueror wins the Battle of Hastings.", y: 1066, lane: "europe", cat: "war", lat: 50.9, lng: 0.5, imp: 3 },
  { t: "The Crusades Begin", d: "European Christians launch military campaigns to the Holy Land.", y: 1096, lane: "westasia", cat: "war", lat: 31.8, lng: 35.2, imp: 3 },
  { t: "Angkor Wat", d: "The Khmer Empire builds the largest religious monument on Earth.", y: 1113, lane: "seasia", cat: "culture", lat: 13.4, lng: 103.9, imp: 4 },
  { t: "Kamakura Shogunate", d: "Samurai rule begins in Japan under the first shogun.", y: 1185, lane: "eastasia", cat: "politics", lat: 35.3, lng: 139.6, imp: 3 },
  { t: "Delhi Sultanate", d: "Muslim dynasties rule much of the Indian subcontinent from Delhi.", y: 1206, lane: "southasia", cat: "politics", lat: 28.6, lng: 77.2, imp: 3 },
  { t: "Mongol Empire", d: "Genghis Khan forges the largest contiguous land empire in history.", y: 1206, lane: "eastasia", cat: "war", lat: 47.9, lng: 106.9, imp: 5 },
  { t: "Easter Island Moai", d: "Rapa Nui islanders carve their monumental stone statues.", y: 1250, lane: "seasia", cat: "culture", lat: -27.1, lng: -109.4, imp: 3 },
  { t: "Māori Settle New Zealand", d: "Polynesian voyagers reach and settle Aotearoa.", y: 1300, lane: "seasia", cat: "exploration", lat: -41.3, lng: 174.8, imp: 3 },
  { t: "Ottoman Empire Founded", d: "Osman I establishes a dynasty that will span three continents.", y: 1299, lane: "westasia", cat: "politics", lat: 40.2, lng: 29.1, imp: 4 },
  { t: "Aztec Tenochtitlan Founded", d: "The Mexica found their capital on a lake in the Valley of Mexico.", y: 1325, lane: "americas", cat: "politics", lat: 19.4, lng: -99.1, imp: 4 },
  { t: "Mali Empire & Mansa Musa", d: "Mansa Musa's legendary pilgrimage displays Mali's vast gold wealth.", y: 1324, lane: "africa", cat: "economy", lat: 16.8, lng: -3, imp: 4 },
  { t: "The Black Death", d: "Plague kills a third of Europe and ravages Asia and Africa.", y: 1347, lane: "global", cat: "nature", imp: 5 },
  { t: "Ming Dynasty", d: "A native Chinese dynasty restores imperial power after Mongol rule.", y: 1368, lane: "eastasia", cat: "politics", lat: 32.1, lng: 118.8, imp: 4 },
  { t: "Joseon Dynasty", d: "A long-lived Korean dynasty is founded.", y: 1392, lane: "eastasia", cat: "politics", lat: 37.6, lng: 127, imp: 3 },
  { t: "Timbuktu Scholarship", d: "Mali's Timbuktu becomes a renowned center of Islamic learning.", y: 1400, lane: "africa", cat: "religion", lat: 16.8, lng: -3, imp: 3 },

  // ── Early modern ────────────────────────────────────────
  { t: "Zheng He's Voyages", d: "Ming China sends vast treasure fleets across the Indian Ocean.", y: 1405, lane: "eastasia", cat: "exploration", lat: 32.1, lng: 118.8, imp: 4 },
  { t: "Gutenberg's Printing Press", d: "Movable-type printing transforms Europe's spread of ideas.", y: 1440, lane: "europe", cat: "science", lat: 50, lng: 8.3, imp: 5 },
  { t: "Inca Empire", d: "The Inca build the largest empire in the pre-Columbian Americas.", y: 1438, lane: "americas", cat: "politics", lat: -13.5, lng: -71.9, imp: 4 },
  { t: "Hangul Created", d: "King Sejong introduces the Korean alphabet.", y: 1443, lane: "eastasia", cat: "culture", lat: 37.6, lng: 127, imp: 3 },
  { t: "Fall of Constantinople", d: "The Ottomans take the Byzantine capital, ending the Roman world.", y: 1453, lane: "westasia", cat: "war", lat: 41, lng: 28.9, imp: 5 },
  { t: "Songhai Empire", d: "West Africa's largest empire dominates the Niger bend and Sahel trade.", y: 1464, lane: "africa", cat: "politics", lat: 16.3, lng: -0.05, imp: 3 },
  { t: "Columbus Reaches America", d: "Columbus's voyage links the Old and New Worlds permanently.", y: 1492, lane: "europe", cat: "exploration", lat: 24, lng: -74.5, imp: 5 },
  { t: "The Columbian Exchange", d: "Crops, animals, people, and diseases move between hemispheres.", y: 1492, lane: "global", cat: "economy", imp: 4 },
  { t: "Protestant Reformation", d: "Martin Luther's theses split Western Christianity.", y: 1517, lane: "europe", cat: "religion", lat: 51.9, lng: 12.6, imp: 4 },
  { t: "Fall of the Aztec Empire", d: "Cortés and allies conquer Tenochtitlan.", y: 1521, lane: "americas", cat: "war", lat: 19.4, lng: -99.1, imp: 4 },
  { t: "Mughal Empire", d: "Babur founds an empire that will rule most of South Asia.", y: 1526, lane: "southasia", cat: "politics", lat: 28.6, lng: 77.2, imp: 4 },
  { t: "Fall of the Inca Empire", d: "Pizarro's expedition topples the Inca state.", y: 1533, lane: "americas", cat: "war", lat: -13.5, lng: -71.9, imp: 3 },
  { t: "Transatlantic Slave Trade", d: "The forced transport of millions of Africans to the Americas begins in earnest.", y: 1526, lane: "global", cat: "economy", imp: 5 },
  { t: "Taj Mahal Built", d: "Shah Jahan builds the marble mausoleum for Mumtaz Mahal.", y: 1632, lane: "southasia", cat: "culture", lat: 27.17, lng: 78.04, imp: 4 },
  { t: "Qing Dynasty", d: "The Manchu found China's last imperial dynasty.", y: 1644, lane: "eastasia", cat: "politics", lat: 39.9, lng: 116.4, imp: 4 },
  { t: "Newton's Principia", d: "Newton's laws of motion and gravity found modern physics.", y: 1687, lane: "europe", cat: "science", lat: 52.2, lng: 0.1, imp: 5 },

  // ── Modern ──────────────────────────────────────────────
  { t: "Industrial Revolution", d: "Steam power and factories transform economies, starting in Britain.", y: 1760, e: 1840, lane: "europe", cat: "economy", lat: 53.5, lng: -2.2, imp: 5 },
  { t: "Cook Charts the Pacific", d: "James Cook maps eastern Australia and the Pacific for Europe.", y: 1770, lane: "seasia", cat: "exploration", lat: -33.9, lng: 151.2, imp: 3 },
  { t: "U.S. Declaration of Independence", d: "Thirteen American colonies declare independence from Britain.", y: 1776, lane: "americas", cat: "politics", lat: 39.95, lng: -75.15, imp: 5 },
  { t: "French Revolution", d: "France overthrows its monarchy and proclaims liberty and equality.", y: 1789, e: 1799, lane: "europe", cat: "politics", lat: 48.85, lng: 2.35, imp: 5 },
  { t: "Latin American Independence", d: "Wars of independence free most of Spanish and Portuguese America.", y: 1810, lane: "americas", cat: "politics", lat: -12, lng: -77, imp: 4 },
  { t: "The Telegraph", d: "Instant long-distance communication begins to shrink the world.", y: 1844, lane: "global", cat: "science", imp: 3 },
  { t: "Darwin's Origin of Species", d: "Evolution by natural selection reframes the story of life.", y: 1859, lane: "europe", cat: "science", lat: 51.3, lng: 0.05, imp: 5 },
  { t: "U.S. Civil War", d: "War over slavery and union reshapes the United States.", y: 1861, e: 1865, lane: "americas", cat: "war", lat: 37.5, lng: -79, imp: 4 },
  { t: "British Raj", d: "The British Crown takes direct rule over India.", y: 1858, lane: "southasia", cat: "politics", lat: 28.6, lng: 77.2, imp: 4 },
  { t: "Meiji Restoration", d: "Japan rapidly modernizes and industrializes.", y: 1868, lane: "eastasia", cat: "politics", lat: 35.7, lng: 139.7, imp: 4 },
  { t: "Suez Canal Opens", d: "A shipping shortcut links the Mediterranean and Red Seas.", y: 1869, lane: "westasia", cat: "economy", lat: 30.6, lng: 32.3, imp: 3 },
  { t: "Electric Light", d: "Edison and others make practical electric lighting a reality.", y: 1879, lane: "americas", cat: "science", lat: 40.6, lng: -74.3, imp: 4 },
  { t: "Scramble for Africa", d: "European powers partition nearly the entire African continent.", y: 1884, lane: "africa", cat: "politics", lat: 0, lng: 20, imp: 4 },
  { t: "Powered Flight", d: "The Wright brothers achieve the first controlled airplane flight.", y: 1903, lane: "americas", cat: "science", lat: 36, lng: -75.7, imp: 5 },
  { t: "World War I", d: "A global war reshapes empires, borders, and society.", y: 1914, e: 1918, lane: "europe", cat: "war", lat: 50.5, lng: 4.5, imp: 5 },
  { t: "1918 Influenza Pandemic", d: "The 'Spanish flu' kills tens of millions worldwide.", y: 1918, lane: "global", cat: "nature", imp: 4 },
  { t: "Great Depression", d: "A worldwide economic collapse throws millions out of work.", y: 1929, lane: "global", cat: "economy", imp: 4 },
  { t: "World War II", d: "The deadliest conflict in history engulfs the globe.", y: 1939, e: 1945, lane: "global", cat: "war", imp: 5 },
  { t: "Nuclear Age", d: "Atomic bombs are used on Hiroshima and Nagasaki.", y: 1945, lane: "eastasia", cat: "war", lat: 34.4, lng: 132.5, imp: 5 },
  { t: "United Nations Founded", d: "Nations create a body to prevent future world wars.", y: 1945, lane: "global", cat: "politics", imp: 4 },
  { t: "Indian Independence", d: "India and Pakistan gain independence and are partitioned.", y: 1947, lane: "southasia", cat: "politics", lat: 28.6, lng: 77.2, imp: 5 },
  { t: "State of Israel Founded", d: "Israel declares independence, reshaping the Middle East.", y: 1948, lane: "westasia", cat: "politics", lat: 32.1, lng: 34.8, imp: 4 },
  { t: "People's Republic of China", d: "Mao proclaims the PRC after the Chinese Civil War.", y: 1949, lane: "eastasia", cat: "politics", lat: 39.9, lng: 116.4, imp: 5 },
  { t: "Structure of DNA", d: "Watson, Crick, and Franklin reveal the double helix.", y: 1953, lane: "europe", cat: "science", lat: 52.2, lng: 0.1, imp: 5 },
  { t: "Space Age Begins", d: "The Soviet Union launches Sputnik, the first satellite.", y: 1957, lane: "global", cat: "science", imp: 4 },
  { t: "African Independence Wave", d: "Seventeen African nations gain independence in a single year.", y: 1960, lane: "africa", cat: "politics", lat: 5, lng: 15, imp: 4 },
  { t: "Moon Landing", d: "Apollo 11 lands the first humans on the Moon.", y: 1969, lane: "global", cat: "science", imp: 5 },
  { t: "The Internet (ARPANET)", d: "The first packet-switched network links distant computers.", y: 1969, lane: "americas", cat: "science", lat: 34.1, lng: -118.4, imp: 5 },
  { t: "Vietnam War Ends", d: "Decades of conflict in Vietnam come to a close.", y: 1975, lane: "seasia", cat: "war", lat: 16, lng: 108, imp: 3 },
  { t: "Fall of the Berlin Wall", d: "The wall opens, signaling the end of the Cold War.", y: 1989, lane: "europe", cat: "politics", lat: 52.5, lng: 13.4, imp: 5 },
  { t: "World Wide Web", d: "Tim Berners-Lee invents the web, opening the internet to everyone.", y: 1989, lane: "europe", cat: "science", lat: 46.2, lng: 6.1, imp: 5 },
  { t: "End of Apartheid", d: "South Africa holds its first fully democratic election.", y: 1994, lane: "africa", cat: "politics", lat: -25.7, lng: 28.2, imp: 4 },
  { t: "Human Genome Sequenced", d: "Scientists complete a first map of human DNA.", y: 2003, lane: "global", cat: "science", imp: 4 },
  { t: "The Smartphone Era", d: "The iPhone puts the internet in everyone's pocket.", y: 2007, lane: "americas", cat: "science", lat: 37.3, lng: -122, imp: 4 },
  { t: "Arab Spring", d: "Pro-democracy uprisings spread across the Middle East and North Africa.", y: 2011, lane: "westasia", cat: "politics", lat: 30, lng: 31.2, imp: 3 },
  { t: "COVID-19 Pandemic", d: "A novel coronavirus spreads worldwide, reshaping daily life.", y: 2020, lane: "global", cat: "nature", imp: 5 },
  { t: "Generative AI", d: "Large language models bring powerful AI to the general public.", y: 2022, lane: "global", cat: "science", imp: 4 },

  // ── Sub-events (revealed by zooming into a composite; see PARENT_OF_EVENT) ──
  // World War II
  { t: "Invasion of Poland", d: "Germany invades Poland; Britain and France declare war.", y: 1939, lane: "europe", cat: "war", lat: 52.2, lng: 21, imp: 3 },
  { t: "Battle of Britain", d: "The RAF repels the German air assault on Britain.", y: 1940, lane: "europe", cat: "war", lat: 51.5, lng: -0.1, imp: 3 },
  { t: "Pearl Harbor", d: "Japan's surprise attack brings the United States into the war.", y: 1941, lane: "americas", cat: "war", lat: 21.36, lng: -157.95, imp: 4 },
  { t: "Battle of Stalingrad", d: "A brutal turning point on the Eastern Front.", y: 1942, e: 1943, lane: "europe", cat: "war", lat: 48.7, lng: 44.5, imp: 4 },
  { t: "The Holocaust", d: "The systematic genocide of six million Jews and millions of others.", y: 1941, e: 1945, lane: "europe", cat: "war", lat: 50.0, lng: 19.2, imp: 5 },
  { t: "D-Day Landings", d: "Allied forces storm the beaches of Normandy.", y: 1944, lane: "europe", cat: "war", lat: 49.4, lng: -0.6, imp: 4 },
  // World War I
  { t: "Assassination at Sarajevo", d: "The killing of Archduke Franz Ferdinand sparks the war.", y: 1914, lane: "europe", cat: "war", lat: 43.86, lng: 18.42, imp: 3 },
  { t: "Battle of the Somme", d: "One of the bloodiest battles in human history.", y: 1916, lane: "europe", cat: "war", lat: 50.0, lng: 2.7, imp: 3 },
  { t: "Treaty of Versailles", d: "The peace terms that formally end the war — and sow the next.", y: 1919, lane: "europe", cat: "politics", lat: 48.8, lng: 2.12, imp: 4 },
  // French Revolution
  { t: "Storming of the Bastille", d: "A Paris mob seizes the royal fortress — the revolution's spark.", y: 1789, lane: "europe", cat: "politics", lat: 48.85, lng: 2.37, imp: 3 },
  { t: "Reign of Terror", d: "Revolutionary tribunals execute thousands, including the king.", y: 1793, e: 1794, lane: "europe", cat: "politics", lat: 48.85, lng: 2.35, imp: 3 },
  { t: "Napoleon's Coup", d: "Napoleon Bonaparte seizes power, ending the revolution.", y: 1799, lane: "europe", cat: "politics", lat: 48.85, lng: 2.35, imp: 3 },
  // Industrial Revolution
  { t: "Watt's Steam Engine", d: "James Watt's improved engine powers the factory age.", y: 1776, lane: "europe", cat: "science", lat: 52.5, lng: -1.9, imp: 3 },
  { t: "First Public Railway", d: "The Stockton & Darlington opens the age of rail.", y: 1825, lane: "europe", cat: "science", lat: 54.6, lng: -1.3, imp: 3 },
  { t: "The Factory System", d: "Mechanised mills reorganise how and where people work.", y: 1780, e: 1840, lane: "europe", cat: "economy", lat: 53.5, lng: -2.2, imp: 3 },
  // Roman Empire
  { t: "Pax Romana Begins", d: "Two centuries of relative peace across the Roman world.", y: -27, e: 180, lane: "europe", cat: "politics", lat: 41.9, lng: 12.5, imp: 3 },
  { t: "Colosseum Completed", d: "Rome opens its great amphitheatre.", y: 80, lane: "europe", cat: "culture", lat: 41.89, lng: 12.49, imp: 3 },
  { t: "Constantine Converts", d: "The emperor embraces Christianity, transforming the empire.", y: 312, lane: "europe", cat: "religion", lat: 41.9, lng: 12.5, imp: 4 },

  // ── Expanded dataset — drafted across regions/themes, Wikipedia-enriched ──
  { t: "First Galaxies Form", d: "The earliest galaxies coalesce from primordial gas within a few hundred million years of the Big Bang.", y: -13400000000, lane: "cosmos", cat: "cosmic", imp: 4, wiki: "Galaxy_formation_and_evolution" },
  { t: "Epoch of Reionization", d: "Radiation from early stars and galaxies reionizes the neutral hydrogen filling the universe.", y: -13300000000, e: -12800000000, lane: "cosmos", cat: "cosmic", imp: 4, wiki: "Reionization" },
  { t: "Snowball Earth", d: "During the Cryogenian, glaciers may have reached the equator in near-global glaciation events.", y: -717000000, e: -635000000, lane: "earth", cat: "nature", imp: 4, wiki: "Snowball_Earth" },
  { t: "Ordovician Mass Extinction", d: "The end-Ordovician extinction wiped out about 85% of marine species amid rapid glaciation.", y: -445000000, lane: "earth", cat: "biology", imp: 4, wiki: "Late_Ordovician_mass_extinction" },
  { t: "First Trees", d: "Archaeopteris and related plants form the first true forests during the Devonian.", y: -385000000, lane: "earth", cat: "biology", imp: 3, wiki: "Archaeopteris" },
  { t: "Late Devonian Extinction", d: "A prolonged series of extinctions devastated marine life, especially reef-building organisms.", y: -372000000, lane: "earth", cat: "biology", imp: 4, wiki: "Late_Devonian_extinction" },
  { t: "Pangaea Forms", d: "Earth's landmasses assemble into the supercontinent Pangaea surrounded by the Panthalassa ocean.", y: -335000000, lane: "earth", cat: "nature", imp: 4, wiki: "Pangaea" },
  { t: "Carboniferous Coal Forests", d: "Vast swampy forests of lycopsids and ferns laid down the coal deposits still mined today.", y: -323000000, e: -299000000, lane: "earth", cat: "biology", imp: 3, wiki: "Carboniferous_rainforest_collapse" },
  { t: "First Mammals", d: "Small shrew-like mammaliaforms such as Morganucodon appear alongside the early dinosaurs.", y: -205000000, lane: "earth", cat: "biology", imp: 4, wiki: "Morganucodon" },
  { t: "Triassic Mass Extinction", d: "The end-Triassic extinction cleared ecological niches that dinosaurs soon came to dominate.", y: -201000000, lane: "earth", cat: "biology", imp: 4, wiki: "Triassic%E2%80%93Jurassic_extinction_event" },
  { t: "Pangaea Breaks Up", d: "Rifting splits Pangaea, opening the Atlantic Ocean and dispersing the modern continents.", y: -175000000, lane: "earth", cat: "nature", imp: 4, wiki: "Pangaea" },
  { t: "Toba Supereruption", d: "The Toba volcano in Sumatra unleashed one of the largest eruptions of the Quaternary, cooling the climate.", y: -74000, lane: "seasia", cat: "nature", lat: 2.68, lng: 98.83, imp: 4, wiki: "Toba_catastrophe_theory" },
  { t: "Last Glacial Maximum", d: "Ice sheets reached their greatest extent, lowering sea levels and reshaping habitats worldwide.", y: -20000, lane: "global", cat: "nature", imp: 4, wiki: "Last_Glacial_Maximum" },
  { t: "Clovis Culture", d: "Paleo-Indian culture known for distinctive fluted stone spear points spread across North America.", y: -11500, e: -10800, lane: "americas", cat: "culture", lat: 34, lng: -103.5, imp: 4, wiki: "Clovis_culture" },
  { t: "Younger Dryas", d: "An abrupt return to cold conditions interrupted the warming at the end of the last ice age.", y: -10900, e: -9700, lane: "global", cat: "nature", imp: 3, wiki: "Younger_Dryas" },
  { t: "The Wheel", d: "The earliest known wheels appear in Mesopotamia, first as potter's wheels and later for transport.", y: -3500, lane: "westasia", cat: "science", lat: 32.5, lng: 45.5, imp: 5, wiki: "Wheel" },
  { t: "Bronze Metallurgy", d: "Smiths in the Near East began alloying copper with tin to produce bronze, harder than either metal.", y: -3300, lane: "westasia", cat: "science", lat: 37, lng: 38, imp: 5, wiki: "Bronze_Age" },
  { t: "Akkadian Empire", d: "Sargon of Akkad founded the world's first multiethnic empire, uniting Mesopotamian city-states under one rule.", y: -2334, e: -2154, lane: "westasia", cat: "politics", lat: 33.1, lng: 44.1, imp: 5, wiki: "Akkadian_Empire" },
  { t: "Third Dynasty of Ur", d: "The Sumerian Renaissance under Ur-Nammu produced the earliest known law code and monumental ziggurats.", y: -2112, e: -2004, lane: "westasia", cat: "politics", lat: 30.96, lng: 46.1, imp: 3, wiki: "Third_Dynasty_of_Ur" },
  { t: "Epic of Gilgamesh", d: "The Mesopotamian poem, among the earliest surviving works of literature, was recorded on clay tablets.", y: -2100, lane: "westasia", cat: "culture", lat: 31.3, lng: 45.6, imp: 4, wiki: "Epic_of_Gilgamesh" },
  { t: "Old Assyrian Empire", d: "Assur grew into a major trading power, establishing merchant colonies across Anatolia.", y: -2025, e: -1378, lane: "westasia", cat: "economy", lat: 35.46, lng: 43.26, imp: 3, wiki: "Old_Assyrian_Empire" },
  { t: "Hittite Empire", d: "The Hittites built an Anatolian empire that rivaled Egypt and pioneered early ironworking.", y: -1650, e: -1178, lane: "westasia", cat: "politics", lat: 40.02, lng: 34.6, imp: 4, wiki: "Hittites" },
  { t: "Mycenaean Greece Flourishes", d: "Bronze Age Greek civilization centered on Mycenae dominated the Aegean before its collapse.", y: -1600, e: -1100, lane: "europe", cat: "culture", lat: 37.7308, lng: 22.7564, imp: 4, wiki: "Mycenaean_Greece" },
  { t: "Shang Dynasty", d: "The earliest Chinese dynasty confirmed by archaeology ruled the Yellow River valley with bronze and writing.", y: -1600, e: -1046, lane: "eastasia", cat: "politics", lat: 36.12, lng: 114.35, imp: 4, wiki: "Shang_dynasty" },
  { t: "Lapita Culture Expansion", d: "Seafaring Lapita peoples spread pottery and settlement across the western Pacific islands.", y: -1600, e: -500, lane: "seasia", cat: "culture", lat: -16, lng: 168, imp: 3, wiki: "Lapita_culture" },
  { t: "Nok Culture", d: "The Nok people of West Africa produced sophisticated terracotta sculpture and practiced early iron smelting.", y: -1500, e: 300, lane: "africa", cat: "culture", lat: 9.5, lng: 8, imp: 3, wiki: "Nok_culture" },
  { t: "Reign of Hatshepsut", d: "One of Egypt's most successful pharaohs, she expanded trade and commissioned grand building projects.", y: -1479, e: -1458, lane: "africa", cat: "politics", lat: 25.72, lng: 32.6, imp: 3, wiki: "Hatshepsut" },
  { t: "Battle of Kadesh", d: "Egyptian and Hittite forces fought one of history's earliest recorded battles, ending in a famous peace treaty.", y: -1274, lane: "westasia", cat: "war", lat: 34.57, lng: 36.52, imp: 4, wiki: "Battle_of_Kadesh" },
  { t: "Iron Metallurgy Spreads", d: "Ironworking developed among the Hittites in Anatolia and spread widely, launching the Iron Age.", y: -1200, lane: "westasia", cat: "science", lat: 40, lng: 35, imp: 5, wiki: "Iron_Age" },
  { t: "Fall of Troy (Trojan War)", d: "Legendary war in which a Greek coalition besieged and sacked the city of Troy in Anatolia.", y: -1184, lane: "europe", cat: "war", lat: 39.9576, lng: 26.2389, imp: 3, wiki: "Trojan_War" },
  { t: "Phoenician Alphabet Spreads", d: "Phoenician traders spread their consonantal alphabet across the Mediterranean, ancestor of most modern scripts.", y: -1050, lane: "westasia", cat: "culture", lat: 34.12, lng: 35.65, imp: 5, wiki: "Phoenician_alphabet" },
  { t: "Kingdom of Israel and Judah", d: "The united Israelite monarchy under David and Solomon later split into the kingdoms of Israel and Judah.", y: -1047, e: -930, lane: "westasia", cat: "politics", lat: 31.78, lng: 35.22, imp: 4, wiki: "Kingdom_of_Israel_(united_monarchy)" },
  { t: "Zhou Dynasty Founded", d: "The Zhou overthrew the Shang and introduced the Mandate of Heaven to legitimize their long rule.", y: -1046, e: -256, lane: "eastasia", cat: "politics", lat: 34.27, lng: 108.95, imp: 4, wiki: "Zhou_dynasty" },
  { t: "Zoroaster and Zoroastrianism", d: "The Iranian prophet Zoroaster founded one of the world's earliest monotheistic-dualist religions.", y: -1000, lane: "westasia", cat: "religion", lat: 37, lng: 58, imp: 4, wiki: "Zoroaster" },
  { t: "Neo-Assyrian Empire", d: "Assyria became the dominant Near Eastern power, ruling from Egypt to the Persian Gulf with a professional army.", y: -911, e: -609, lane: "westasia", cat: "politics", lat: 36.36, lng: 43.15, imp: 5, wiki: "Neo-Assyrian_Empire" },
  { t: "Chavín Culture Flourishes", d: "Andean religious and artistic tradition centered on Chavín de Huántar shaped early Peruvian civilization.", y: -900, e: -200, lane: "americas", cat: "religion", lat: -9.59, lng: -77.18, imp: 4, wiki: "Chav%C3%ADn_culture" },
  { t: "Greek Colonization Expands", d: "Greek city-states founded colonies across the Mediterranean and Black Sea coasts.", y: -750, e: -550, lane: "europe", cat: "exploration", imp: 3, wiki: "Greek_colonisation" },
  { t: "Nubian Conquest of Egypt", d: "Kushite king Piye conquered Egypt, founding the Twenty-fifth Dynasty of Nubian pharaohs.", y: -744, e: -656, lane: "africa", cat: "war", lat: 18.55, lng: 31.83, imp: 3, wiki: "Twenty-fifth_Dynasty_of_Egypt" },
  { t: "The Upanishads", d: "Foundational Sanskrit texts of Hindu philosophy explore Brahman, atman, and the nature of reality.", y: -700, lane: "southasia", cat: "religion", lat: 26, lng: 82, imp: 4, wiki: "Upanishads" },
  { t: "Library of Ashurbanipal", d: "The Assyrian king assembled a vast royal library of cuneiform tablets at Nineveh.", y: -668, lane: "westasia", cat: "culture", lat: 36.36, lng: 43.15, imp: 3, wiki: "Library_of_Ashurbanipal" },
  { t: "Invention of Coinage", d: "The kingdom of Lydia struck the first standardized metal coins, revolutionizing trade and money.", y: -600, lane: "westasia", cat: "economy", lat: 38.5, lng: 28, imp: 5, wiki: "Lydian_coinage" },
  { t: "Hebrew Bible Compiled", d: "The texts of the Hebrew Bible take shape, later canonized during the Second Temple period.", y: -600, e: -200, lane: "westasia", cat: "religion", lat: 31.78, lng: 35.23, imp: 5, wiki: "Hebrew_Bible" },
  { t: "Solon's Reforms in Athens", d: "Athenian statesman Solon enacted political and economic reforms that laid groundwork for democracy.", y: -594, lane: "europe", cat: "politics", lat: 37.9838, lng: 23.7275, imp: 4, wiki: "Solon" },
  { t: "Babylonian Captivity", d: "Nebuchadnezzar II conquered Jerusalem and exiled the Judeans to Babylon.", y: -586, e: -538, lane: "westasia", cat: "war", lat: 32.54, lng: 44.42, imp: 4, wiki: "Babylonian_captivity" },
  { t: "Cyrus the Great Founds Achaemenid Empire", d: "Cyrus II conquered Media, Lydia, and Babylon, creating the largest empire the world had yet seen.", y: -550, lane: "westasia", cat: "politics", lat: 30.2, lng: 53.17, imp: 5, wiki: "Cyrus_the_Great" },
  { t: "Laozi and Daoism", d: "The semi-legendary sage Laozi is credited with the Tao Te Ching, foundational text of Daoism.", y: -550, lane: "eastasia", cat: "religion", lat: 34, lng: 113, imp: 4, wiki: "Laozi" },
  { t: "Mahavira and Jainism", d: "Mahavira, the 24th Tirthankara, revitalizes Jainism with its doctrine of nonviolence and asceticism.", y: -540, lane: "southasia", cat: "religion", lat: 25, lng: 85, imp: 4, wiki: "Mahavira" },
  { t: "Cyrus Cylinder", d: "Cyrus issued a Babylonian clay cylinder often cited as an early charter of tolerance and human rights.", y: -539, lane: "westasia", cat: "politics", lat: 32.54, lng: 44.42, imp: 3, wiki: "Cyrus_Cylinder" },
  { t: "Pythagorean Mathematics", d: "Pythagoras and his school advanced geometry and number theory in the Greek world.", y: -530, lane: "europe", cat: "science", lat: 37.7, lng: 26.9, imp: 4, wiki: "Pythagoras" },
  { t: "Behistun Inscription", d: "Darius I carved a trilingual cliff inscription that later enabled the decipherment of cuneiform.", y: -520, lane: "westasia", cat: "culture", lat: 34.39, lng: 47.44, imp: 3, wiki: "Behistun_Inscription" },
  { t: "Nazca Lines Created", d: "The Nazca people etched vast geoglyphs of animals and shapes into the Peruvian desert.", y: -500, e: 500, lane: "americas", cat: "culture", lat: -14.7, lng: -75.13, imp: 4, wiki: "Nazca_Lines" },
  { t: "Battle of Marathon", d: "Athenians defeated the invading Persian army on the plain of Marathon during the first Persian invasion.", y: -490, lane: "europe", cat: "war", lat: 38.15, lng: 23.9667, imp: 4, wiki: "Battle_of_Marathon" },
  { t: "Battle of Thermopylae", d: "A small Greek force led by Spartan king Leonidas held the pass against a vast Persian army.", y: -480, lane: "europe", cat: "war", lat: 38.7961, lng: 22.5364, imp: 4, wiki: "Battle_of_Thermopylae" },
  { t: "Battle of Salamis", d: "The Greek fleet decisively defeated the Persian navy in the straits near Salamis.", y: -480, lane: "europe", cat: "war", lat: 37.9469, lng: 23.5697, imp: 4, wiki: "Battle_of_Salamis" },
  { t: "Warring States Period", d: "Rival Chinese states waged constant war amid a flourishing of philosophy until Qin's unification.", y: -475, e: -221, lane: "eastasia", cat: "war", lat: 34.5, lng: 113.5, imp: 4, wiki: "Warring_States_period" },
  { t: "Greek Tragedy at Athens", d: "Aeschylus, Sophocles, and Euripides establish theatre at the Athenian festivals of Dionysus.", y: -472, lane: "europe", cat: "culture", lat: 37.97, lng: 23.73, imp: 4, wiki: "Greek_tragedy" },
  { t: "Peloponnesian War", d: "A protracted conflict between Athens and Sparta and their allies for hegemony over Greece.", y: -431, e: -404, lane: "europe", cat: "war", lat: 37.9838, lng: 23.7275, imp: 4, wiki: "Peloponnesian_War" },
  { t: "Hippocratic Medicine", d: "Hippocrates founded a school separating medicine from superstition, grounding it in observation.", y: -420, lane: "europe", cat: "science", lat: 36.9, lng: 27.3, imp: 4, wiki: "Hippocrates" },
  { t: "Trial and Death of Socrates", d: "The Athenian philosopher Socrates was condemned and executed by drinking hemlock.", y: -399, lane: "europe", cat: "culture", lat: 37.9838, lng: 23.7275, imp: 4, wiki: "Trial_of_Socrates" },
  { t: "Plato Founds the Academy", d: "Plato established his philosophical school in Athens, a foundational institution of Western thought.", y: -387, lane: "europe", cat: "culture", lat: 37.9922, lng: 23.7078, imp: 4, wiki: "Platonic_Academy" },
  { t: "Aristotle Founds the Lyceum", d: "Aristotle established his school in Athens, advancing logic, biology, and natural philosophy.", y: -334, lane: "europe", cat: "science", lat: 37.9755, lng: 23.7448, imp: 4, wiki: "Aristotle" },
  { t: "Kingdom of Meroë", d: "The Kushite capital moved to Meroë, a wealthy center of ironworking, trade, and pyramid-building.", y: -300, e: 350, lane: "africa", cat: "politics", lat: 16.93, lng: 33.72, imp: 3, wiki: "Meroë" },
  { t: "Yayoi Period", d: "Rice agriculture, bronze and iron reached Japan, transforming its society from the Jōmon era.", y: -300, e: 300, lane: "eastasia", cat: "culture", lat: 33.6, lng: 130.4, imp: 3, wiki: "Yayoi_period" },
  { t: "Euclid's Elements", d: "Euclid compiled the Elements in Alexandria, systematizing geometry as a logical deductive system.", y: -300, lane: "africa", cat: "science", lat: 31.2, lng: 29.9, imp: 5, wiki: "Euclid's_Elements" },
  { t: "Edicts of Ashoka", d: "Emperor Ashoka inscribed pillars and rocks across India promoting Buddhist ethics and dharma.", y: -268, e: -232, lane: "southasia", cat: "religion", lat: 25, lng: 85, imp: 4, wiki: "Edicts_of_Ashoka" },
  { t: "Carthage vs Rome: Punic Wars", d: "Rome and Carthage fought three wars for Mediterranean dominance, ending in Carthage's destruction.", y: -264, e: -146, lane: "africa", cat: "war", lat: 36.85, lng: 10.32, imp: 5, wiki: "Punic_Wars" },
  { t: "First Punic War", d: "Rome and Carthage fought their first war for control of Sicily and the western Mediterranean.", y: -264, e: -241, lane: "europe", cat: "war", imp: 3, wiki: "First_Punic_War" },
  { t: "Archimedes' Discoveries", d: "Archimedes of Syracuse advanced mechanics, hydrostatics, and mathematics, including pi and levers.", y: -250, lane: "europe", cat: "science", lat: 37.1, lng: 15.3, imp: 5, wiki: "Archimedes" },
  { t: "Parthian Empire", d: "The Parthians ruled Iran and Mesopotamia for centuries, becoming Rome's great eastern rival.", y: -247, e: 224, lane: "westasia", cat: "politics", lat: 33.09, lng: 44.58, imp: 4, wiki: "Parthian_Empire" },
  { t: "Eratosthenes Measures Earth", d: "Eratosthenes estimated the circumference of the Earth using shadows at Alexandria and Syene.", y: -240, lane: "africa", cat: "science", lat: 31.2, lng: 29.9, imp: 4, wiki: "Eratosthenes" },
  { t: "Hannibal Crosses the Alps", d: "The Carthaginian general led his army and war elephants over the Alps to invade Roman Italy.", y: -218, lane: "africa", cat: "war", lat: 45.1, lng: 6.9, imp: 4, wiki: "Hannibal" },
  { t: "Second Punic War and Hannibal", d: "Hannibal crossed the Alps to invade Italy in Rome's second great war against Carthage.", y: -218, e: -201, lane: "europe", cat: "war", imp: 4, wiki: "Second_Punic_War" },
  { t: "The Bhagavad Gita", d: "The dialogue between Krishna and Arjuna becomes a central scripture of Hindu thought.", y: -200, lane: "southasia", cat: "religion", lat: 29, lng: 76.8, imp: 4, wiki: "Bhagavad_Gita" },
  { t: "The Astrolabe", d: "The astrolabe, an astronomical calculating instrument, was developed in the Hellenistic Greek world.", y: -150, lane: "europe", cat: "science", lat: 37.9, lng: 23.7, imp: 4, wiki: "Astrolabe" },
  { t: "Destruction of Carthage", d: "Rome razed Carthage at the end of the Third Punic War, ending Carthaginian power.", y: -146, lane: "europe", cat: "war", lat: 36.8528, lng: 10.3233, imp: 4, wiki: "Third_Punic_War" },
  { t: "Confucian Canon Established", d: "Han-era scholars codify the Five Classics, making Confucianism the basis of Chinese statecraft.", y: -136, lane: "eastasia", cat: "religion", lat: 34.3, lng: 108.9, imp: 4, wiki: "Chinese_classics" },
  { t: "The Antikythera Mechanism", d: "A Greek geared device modeled the positions of the sun, moon, and planets, an ancient analog computer.", y: -100, lane: "europe", cat: "science", lat: 35.9, lng: 23.3, imp: 4, wiki: "Antikythera_mechanism" },
  { t: "Caesar's Conquest of Gaul", d: "Julius Caesar conquered the Gallic tribes, extending Roman rule to the Rhine and Atlantic.", y: -58, e: -50, lane: "europe", cat: "war", lat: 47, lng: 3, imp: 4, wiki: "Gallic_Wars" },
  { t: "Three Kingdoms of Korea", d: "Goguryeo, Baekje and Silla contended for the peninsula until Silla's unification in 668.", y: -57, e: 668, lane: "eastasia", cat: "politics", lat: 37.57, lng: 126.98, imp: 3, wiki: "Three_Kingdoms_of_Korea" },
  { t: "Battle of Carrhae", d: "The Parthians annihilated a Roman army under Crassus, one of Rome's worst defeats.", y: -53, lane: "westasia", cat: "war", lat: 36.86, lng: 39.03, imp: 3, wiki: "Battle_of_Carrhae" },
  { t: "Assassination of Julius Caesar", d: "A group of Roman senators stabbed the dictator Julius Caesar to death on the Ides of March.", y: -44, lane: "europe", cat: "politics", lat: 41.8955, lng: 12.4823, imp: 5, wiki: "Assassination_of_Julius_Caesar" },
  { t: "Cleopatra and the Fall of Ptolemaic Egypt", d: "The death of Cleopatra VII ended the Ptolemaic dynasty and brought Egypt under Roman rule.", y: -30, lane: "africa", cat: "politics", lat: 31.2, lng: 29.92, imp: 4, wiki: "Cleopatra" },
  { t: "Augustus Becomes First Emperor", d: "Octavian was granted the title Augustus, inaugurating the Roman Empire and the principate.", y: -27, lane: "europe", cat: "politics", lat: 41.9028, lng: 12.4964, imp: 5, wiki: "Augustus" },
  { t: "Virgil's Aeneid", d: "Virgil composes the Latin epic tracing Rome's mythic origins to the Trojan hero Aeneas.", y: -19, lane: "europe", cat: "culture", lat: 41.9, lng: 12.5, imp: 4, wiki: "Aeneid" },
  { t: "Andromeda Approaches", d: "The Andromeda Galaxy is moving toward the Milky Way and will begin merging in roughly 4.5 billion years.", y: -1, lane: "cosmos", cat: "cosmic", imp: 3, wiki: "Andromeda%E2%80%93Milky_Way_collision" },
  { t: "Trưng Sisters' Revolt", d: "Two sisters led a Vietnamese uprising that briefly expelled Chinese Han rule.", y: 40, e: 43, lane: "seasia", cat: "war", lat: 21, lng: 105.85, imp: 3, wiki: "Trưng_sisters" },
  { t: "Kingdom of Funan", d: "Southeast Asia's earliest known state thrived on Mekong delta trade with India and China.", y: 68, e: 550, lane: "seasia", cat: "politics", lat: 10.5, lng: 105, imp: 3, wiki: "Funan" },
  { t: "Eruption of Vesuvius Buries Pompeii", d: "Mount Vesuvius erupted, burying the Roman towns of Pompeii and Herculaneum under ash.", y: 79, lane: "europe", cat: "culture", lat: 40.7484, lng: 14.4989, imp: 3, wiki: "Eruption_of_Mount_Vesuvius_in_79_AD" },
  { t: "Moche Civilization", d: "Coastal Peruvian culture built adobe pyramids and produced sophisticated ceramics and metalwork.", y: 100, e: 800, lane: "americas", cat: "culture", lat: -8.1, lng: -79, imp: 3, wiki: "Moche_culture" },
  { t: "Ptolemy's Almagest", d: "Claudius Ptolemy compiled the Almagest, the definitive geocentric model of the cosmos for centuries.", y: 150, lane: "africa", cat: "science", lat: 31.2, lng: 29.9, imp: 5, wiki: "Almagest" },
  { t: "Battle of Red Cliffs", d: "Allied southern warlords defeated Cao Cao on the Yangtze, cementing China's Three Kingdoms division.", y: 208, lane: "eastasia", cat: "war", lat: 29.86, lng: 113.62, imp: 3, wiki: "Battle_of_Red_Cliffs" },
  { t: "Sasanian Empire", d: "The Sasanians restored a centralized Persian empire that became Byzantium's great rival for four centuries.", y: 224, e: 651, lane: "westasia", cat: "politics", lat: 33.09, lng: 44.58, imp: 5, wiki: "Sasanian_Empire" },
  { t: "Mani and Manichaeism", d: "The prophet Mani founded a dualist religion that spread from Rome to China before being suppressed.", y: 240, lane: "westasia", cat: "religion", lat: 33.09, lng: 44.58, imp: 3, wiki: "Manichaeism" },
  { t: "Diocletian's Tetrarchy", d: "Emperor Diocletian reorganized the empire under a system of four co-rulers to stabilize Roman rule.", y: 293, lane: "europe", cat: "politics", imp: 3, wiki: "Tetrarchy" },
  { t: "Edict of Milan Legalizes Christianity", d: "Constantine and Licinius proclaimed religious tolerance, ending persecution of Christians.", y: 313, lane: "europe", cat: "religion", imp: 4, wiki: "Edict_of_Milan" },
  { t: "Christian Monasticism Begins", d: "Anthony of Egypt and Pachomius pioneer desert monastic communities that shape the medieval church.", y: 320, lane: "africa", cat: "religion", lat: 27, lng: 31, imp: 3, wiki: "Christian_monasticism" },
  { t: "First Council of Nicaea", d: "The first ecumenical council of bishops defined core Christian doctrine and the Nicene Creed.", y: 325, lane: "europe", cat: "religion", lat: 40.4297, lng: 29.7183, imp: 4, wiki: "First_Council_of_Nicaea" },
  { t: "Sack of Rome by the Visigoths", d: "Alaric's Visigoths captured and plundered the city of Rome, shocking the Roman world.", y: 410, lane: "europe", cat: "war", lat: 41.9028, lng: 12.4964, imp: 4, wiki: "Sack_of_Rome_(410)" },
  { t: "Nalanda University", d: "A great Buddhist monastic university in Bihar drew scholars from across Asia for centuries.", y: 427, e: 1197, lane: "southasia", cat: "culture", lat: 25.14, lng: 85.44, imp: 4, wiki: "Nalanda_mahavihara" },
  { t: "Reign of Justinian I", d: "The Byzantine emperor Justinian reconquered lost lands and codified Roman law in the Corpus Juris Civilis.", y: 527, e: 565, lane: "europe", cat: "politics", lat: 41.0082, lng: 28.9784, imp: 4, wiki: "Justinian_I" },
  { t: "Tiwanaku Empire", d: "Andean state near Lake Titicaca became a major religious and political center in the Bolivian highlands.", y: 550, e: 1000, lane: "americas", cat: "politics", lat: -16.55, lng: -68.67, imp: 3, wiki: "Tiwanaku" },
  { t: "Prince Shōtoku's Reforms", d: "The regent promoted Buddhism and a centralized state, shaping early Japanese governance.", y: 574, e: 622, lane: "eastasia", cat: "politics", lat: 34.6, lng: 135.7, imp: 3, wiki: "Prince_Shōtoku" },
  { t: "Wari Empire", d: "Highland Andean empire built an extensive administrative and road network across ancient Peru.", y: 600, e: 1000, lane: "americas", cat: "politics", lat: -13.05, lng: -74.24, imp: 3, wiki: "Wari_Empire" },
  { t: "Grand Canal Completed", d: "Sui emperors linked northern and southern China with the world's longest artificial waterway.", y: 609, lane: "eastasia", cat: "economy", lat: 34, lng: 116, imp: 4, wiki: "Grand_Canal_(China)" },
  { t: "The Concept of Zero", d: "Indian mathematicians formalized zero as a number, a cornerstone of the decimal place-value system.", y: 628, lane: "southasia", cat: "science", lat: 23.2, lng: 77.4, imp: 5, wiki: "Brahmagupta" },
  { t: "Battle of Yarmuk", d: "Arab Muslim forces decisively defeated the Byzantines, opening the Levant to Islamic conquest.", y: 636, lane: "westasia", cat: "war", lat: 32.75, lng: 35.9, imp: 5, wiki: "Battle_of_the_Yarmuk" },
  { t: "Umayyad Caliphate", d: "The Umayyads built the largest empire yet, stretching from Spain to Central Asia from their Damascus capital.", y: 661, e: 750, lane: "westasia", cat: "politics", lat: 33.51, lng: 36.29, imp: 5, wiki: "Umayyad_Caliphate" },
  { t: "Dome of the Rock Built", d: "The Umayyad caliph Abd al-Malik completed the iconic Islamic shrine in Jerusalem.", y: 691, lane: "westasia", cat: "religion", lat: 31.78, lng: 35.24, imp: 4, wiki: "Dome_of_the_Rock" },
  { t: "Adi Shankara's Vedanta", d: "The philosopher consolidated Advaita Vedanta and revitalized Hindu thought across India.", y: 700, e: 750, lane: "southasia", cat: "religion", lat: 10.25, lng: 76.2, imp: 3, wiki: "Adi_Shankara" },
  { t: "Bhakti Movement", d: "Devotional poet-saints spread personal worship in vernacular languages across the subcontinent.", y: 700, e: 1600, lane: "southasia", cat: "religion", lat: 20, lng: 77, imp: 3, wiki: "Bhakti_movement" },
  { t: "Nara Period", d: "Japan built its first permanent capital at Nara and produced its earliest written chronicles.", y: 710, e: 794, lane: "eastasia", cat: "culture", lat: 34.68, lng: 135.8, imp: 3, wiki: "Nara_period" },
  { t: "Abbasid Caliphate", d: "The Abbasids overthrew the Umayyads and ushered in a golden age of science centered on Baghdad.", y: 750, e: 1258, lane: "westasia", cat: "politics", lat: 33.31, lng: 44.37, imp: 5, wiki: "Abbasid_Caliphate" },
  { t: "An Lushan Rebellion", d: "A devastating revolt against the Tang killed millions and permanently weakened the dynasty.", y: 755, e: 763, lane: "eastasia", cat: "war", lat: 34.34, lng: 108.94, imp: 4, wiki: "An_Lushan_rebellion" },
  { t: "Founding of Baghdad", d: "Caliph al-Mansur founded the round city of Baghdad, which became the world's largest urban center.", y: 762, lane: "westasia", cat: "politics", lat: 33.31, lng: 44.37, imp: 4, wiki: "Baghdad" },
  { t: "Viking Raid on Lindisfarne", d: "Norse raiders attacked the monastery of Lindisfarne, marking the start of the Viking Age.", y: 793, lane: "europe", cat: "war", lat: 55.6811, lng: -1.8036, imp: 3, wiki: "Lindisfarne" },
  { t: "Heian Period", d: "Japan's classical age of court culture produced The Tale of Genji and refined aristocratic arts.", y: 794, e: 1185, lane: "eastasia", cat: "culture", lat: 35.01, lng: 135.77, imp: 4, wiki: "Heian_period" },
  { t: "House of Wisdom", d: "Baghdad's great intellectual center translated and advanced Greek, Persian, and Indian knowledge.", y: 800, lane: "westasia", cat: "science", lat: 33.31, lng: 44.37, imp: 4, wiki: "House_of_Wisdom" },
  { t: "Coronation of Charlemagne", d: "Pope Leo III crowned Charlemagne Emperor of the Romans, reviving imperial rule in the West.", y: 800, lane: "europe", cat: "politics", lat: 41.9022, lng: 12.4539, imp: 4, wiki: "Charlemagne" },
  { t: "Borobudur Built", d: "The Sailendra dynasty raised the world's largest Buddhist temple in central Java.", y: 800, e: 850, lane: "seasia", cat: "religion", lat: -7.61, lng: 110.2, imp: 3, wiki: "Borobudur" },
  { t: "Classic Maya Collapse", d: "Southern lowland Maya cities were abandoned amid drought, warfare, and political fragmentation.", y: 800, e: 900, lane: "americas", cat: "politics", lat: 17.22, lng: -89.62, imp: 4, wiki: "Classic_Maya_collapse" },
  { t: "Chichen Itza Rises", d: "The Maya-Toltec city of Chichen Itza became a dominant power in the northern Yucatán Peninsula.", y: 800, e: 1200, lane: "americas", cat: "culture", lat: 20.68, lng: -88.57, imp: 4, wiki: "Chichen_Itza" },
  { t: "Mississippian Culture Spreads", d: "Mound-building societies flourished across the American Southeast and Midwest with maize agriculture.", y: 800, e: 1600, lane: "americas", cat: "culture", lat: 34, lng: -90, imp: 3, wiki: "Mississippian_culture" },
  { t: "Khmer Empire", d: "A Hindu-Buddhist empire centered on Angkor dominated mainland Southeast Asia for six centuries.", y: 802, e: 1431, lane: "seasia", cat: "politics", lat: 13.41, lng: 103.86, imp: 4, wiki: "Khmer_Empire" },
  { t: "Al-Khwarizmi and Algebra", d: "The Persian mathematician's treatise founded algebra and gave the world the word and the algorithm.", y: 820, lane: "westasia", cat: "science", lat: 33.31, lng: 44.37, imp: 4, wiki: "Al-Khwarizmi" },
  { t: "Ancestral Puebloans at Chaco Canyon", d: "Ancestral Puebloans built monumental great houses and a road network across the Colorado Plateau.", y: 850, e: 1150, lane: "americas", cat: "culture", lat: 36.06, lng: -107.96, imp: 3, wiki: "Ancestral_Puebloans" },
  { t: "Swahili City-States", d: "Coastal East African trading towns like Kilwa flourished on Indian Ocean commerce in gold, ivory, and slaves.", y: 900, e: 1500, lane: "africa", cat: "economy", lat: -8.96, lng: 39.5, imp: 3, wiki: "Swahili_coast" },
  { t: "Toltec Civilization at Tula", d: "The Toltecs built a militarized state centered on Tula that influenced later Mesoamerican cultures.", y: 900, e: 1150, lane: "americas", cat: "politics", lat: 20.06, lng: -99.34, imp: 3, wiki: "Toltec" },
  { t: "Al-Razi and Clinical Medicine", d: "The Persian physician al-Razi advanced clinical medicine and distinguished smallpox from measles.", y: 900, lane: "westasia", cat: "science", lat: 35.6, lng: 51.4, imp: 4, wiki: "Al-Razi" },
  { t: "Goryeo Dynasty", d: "The dynasty that gave Korea its name unified the peninsula and produced celebrated celadon.", y: 918, e: 1392, lane: "eastasia", cat: "politics", lat: 37.97, lng: 126.55, imp: 3, wiki: "Goryeo" },
  { t: "Battle of Bạch Đằng", d: "Ngô Quyền's victory over southern Han forces secured Vietnamese independence from China.", y: 938, lane: "seasia", cat: "war", lat: 20.9, lng: 106.7, imp: 3, wiki: "Battle_of_Bạch_Đằng_(938)" },
  { t: "Tuʻi Tonga Empire", d: "A Pacific maritime empire based in Tonga extended influence across a wide oceanic sphere.", y: 950, e: 1865, lane: "seasia", cat: "politics", lat: -21.13, lng: -175.2, imp: 3, wiki: "Tuʻi_Tonga_Empire" },
  { t: "Fatimid Caliphate Founds Cairo", d: "The Shia Fatimid dynasty founded Cairo and the al-Azhar mosque-university.", y: 969, lane: "africa", cat: "politics", lat: 30.05, lng: 31.26, imp: 4, wiki: "Fatimid_Caliphate" },
  { t: "Norse Settlement at L'Anse aux Meadows", d: "Norse explorers established a short-lived settlement in Newfoundland, the first Europeans in the Americas.", y: 1000, lane: "americas", cat: "exploration", lat: 51.6, lng: -55.53, imp: 4, wiki: "L%27Anse_aux_Meadows" },
  { t: "The Tale of Genji", d: "Murasaki Shikibu writes what is often called the world's first novel at the Heian court.", y: 1008, lane: "eastasia", cat: "culture", lat: 35, lng: 135.77, imp: 4, wiki: "The_Tale_of_Genji" },
  { t: "Rajendra Chola's Naval Reach", d: "The Chola emperor projected sea power to the Ganges and Southeast Asia, sacking Srivijaya.", y: 1014, e: 1044, lane: "southasia", cat: "war", lat: 10.77, lng: 79.13, imp: 3, wiki: "Rajendra_Chola_I" },
  { t: "Ibn al-Haytham's Optics", d: "The Arab polymath pioneered the scientific method and modern optics in his Book of Optics.", y: 1015, lane: "africa", cat: "science", lat: 30.05, lng: 31.26, imp: 4, wiki: "Ibn_al-Haytham" },
  { t: "Avicenna's Canon of Medicine", d: "Ibn Sina completed the Canon of Medicine, a medical encyclopedia used across Eurasia for centuries.", y: 1025, lane: "westasia", cat: "science", lat: 39.6, lng: 66.9, imp: 4, wiki: "The_Canon_of_Medicine" },
  { t: "Almoravid Dynasty", d: "A Berber Muslim movement built an empire spanning the Maghreb and al-Andalus from Marrakesh.", y: 1040, e: 1147, lane: "africa", cat: "religion", lat: 31.63, lng: -7.99, imp: 3, wiki: "Almoravid_dynasty" },
  { t: "East-West Schism", d: "Mutual excommunications split Christianity into the Roman Catholic and Eastern Orthodox churches.", y: 1054, lane: "europe", cat: "religion", lat: 41.9, lng: 12.5, imp: 4, wiki: "East%E2%80%93West_Schism" },
  { t: "Battle of Hastings", d: "William of Normandy defeated King Harold, leading to the Norman conquest of England.", y: 1066, lane: "europe", cat: "war", lat: 50.9116, lng: 0.4874, imp: 4, wiki: "Battle_of_Hastings" },
  { t: "The Magnetic Compass", d: "Chinese navigators adopted the magnetic compass for maritime use, transforming sea travel.", y: 1088, lane: "eastasia", cat: "science", lat: 34.3, lng: 108.9, imp: 5, wiki: "Compass" },
  { t: "Almohad Caliphate", d: "The Almohads overthrew the Almoravids and ruled a unified North Africa and Muslim Spain.", y: 1121, e: 1269, lane: "africa", cat: "politics", lat: 31.63, lng: -7.99, imp: 3, wiki: "Almohad_Caliphate" },
  { t: "Gothic Cathedrals Rise", d: "Soaring cathedrals like Chartres pioneer pointed arches, flying buttresses, and vast stained glass.", y: 1140, e: 1300, lane: "europe", cat: "culture", lat: 48.45, lng: 1.49, imp: 3, wiki: "Gothic_architecture" },
  { t: "Founding of the Iroquois Confederacy", d: "Five Haudenosaunee nations united under the Great Law of Peace in the northeastern woodlands.", y: 1142, lane: "americas", cat: "politics", lat: 43, lng: -76, imp: 3, wiki: "Iroquois" },
  { t: "Genpei War", d: "The Minamoto defeated the Taira clan, ushering in Japan's first shogunate and samurai rule.", y: 1180, e: 1185, lane: "eastasia", cat: "war", lat: 34.05, lng: 131, imp: 3, wiki: "Genpei_War" },
  { t: "Saladin Retakes Jerusalem", d: "After the Battle of Hattin, Saladin captured Jerusalem from the Crusaders, sparking the Third Crusade.", y: 1187, lane: "westasia", cat: "war", lat: 31.78, lng: 35.22, imp: 4, wiki: "Saladin" },
  { t: "Fibonacci Introduces Arabic Numerals", d: "Leonardo of Pisa's Liber Abaci brought Hindu-Arabic numerals and calculation methods to Europe.", y: 1202, lane: "europe", cat: "science", lat: 43.7, lng: 10.4, imp: 4, wiki: "Fibonacci" },
  { t: "Genghis Khan Unites Mongols", d: "Temüjin united the steppe tribes and was proclaimed Genghis Khan, launching vast conquests.", y: 1206, lane: "eastasia", cat: "politics", lat: 47.9, lng: 106.9, imp: 5, wiki: "Genghis_Khan" },
  { t: "Magna Carta Sealed", d: "King John of England agreed to Magna Carta, limiting royal power and protecting certain rights.", y: 1215, lane: "europe", cat: "politics", lat: 51.4436, lng: -0.5675, imp: 5, wiki: "Magna_Carta" },
  { t: "Mongol Sack of Baghdad", d: "Hulagu Khan's Mongols destroyed Baghdad and killed the last Abbasid caliph, ending the Islamic golden age.", y: 1258, lane: "westasia", cat: "war", lat: 33.31, lng: 44.37, imp: 5, wiki: "Siege_of_Baghdad_(1258)" },
  { t: "Battle of Ain Jalut", d: "The Egyptian Mamluks halted the previously unstoppable Mongol advance in the Levant.", y: 1260, lane: "westasia", cat: "war", lat: 32.55, lng: 35.35, imp: 4, wiki: "Battle_of_Ain_Jalut" },
  { t: "Ethiopian Solomonic Dynasty", d: "The Solomonic dynasty rose to rule Ethiopia, claiming descent from King Solomon and lasting until 1974.", y: 1270, e: 1974, lane: "africa", cat: "politics", lat: 12.03, lng: 39.04, imp: 3, wiki: "Solomonic_dynasty" },
  { t: "Kublai Khan Founds Yuan", d: "Genghis's grandson Kublai Khan conquered Song China and established the Yuan dynasty.", y: 1271, e: 1368, lane: "eastasia", cat: "politics", lat: 39.9, lng: 116.4, imp: 4, wiki: "Yuan_dynasty" },
  { t: "Mongol Invasions of Japan", d: "Kublai Khan's fleets were twice repelled, partly by typhoons remembered as the kamikaze.", y: 1274, e: 1281, lane: "eastasia", cat: "war", lat: 33.6, lng: 130.4, imp: 4, wiki: "Mongol_invasions_of_Japan" },
  { t: "Majapahit Empire", d: "A Javanese maritime empire dominated the Indonesian archipelago at its 14th-century height.", y: 1293, e: 1527, lane: "seasia", cat: "politics", lat: -7.55, lng: 112.4, imp: 3, wiki: "Majapahit" },
  { t: "Dante's Divine Comedy", d: "Dante Alighieri completes his allegorical journey through Hell, Purgatory, and Paradise.", y: 1320, lane: "europe", cat: "culture", lat: 43.77, lng: 11.26, imp: 4, wiki: "Divine_Comedy" },
  { t: "Ibn Battuta's Travels", d: "The Moroccan scholar journeyed across Africa and Asia, chronicling the medieval Muslim world.", y: 1325, e: 1354, lane: "africa", cat: "exploration", lat: 35.76, lng: -5.83, imp: 3, wiki: "Ibn_Battuta" },
  { t: "Vijayanagara Empire", d: "A powerful South Indian empire flourished for two centuries with its capital at Hampi.", y: 1336, e: 1646, lane: "southasia", cat: "politics", lat: 15.34, lng: 76.46, imp: 3, wiki: "Vijayanagara_Empire" },
  { t: "Hundred Years' War", d: "England and France fought a series of conflicts over the French throne and territory.", y: 1337, e: 1453, lane: "europe", cat: "war", imp: 4, wiki: "Hundred_Years'_War" },
  { t: "Medici Bank Founded", d: "The Medici family established a banking network in Florence, pioneering modern financial practices.", y: 1397, lane: "europe", cat: "economy", lat: 43.8, lng: 11.3, imp: 4, wiki: "Medici_Bank" },
  { t: "Malacca Sultanate", d: "A wealthy Malay port-state controlled the strategic strait and spread Islam across the region.", y: 1400, e: 1511, lane: "seasia", cat: "economy", lat: 2.19, lng: 102.25, imp: 3, wiki: "Malacca_Sultanate" },
  { t: "Joan of Arc Lifts the Siege of Orleans", d: "The French peasant girl Joan of Arc rallied French forces to break the English siege of Orleans.", y: 1429, lane: "europe", cat: "war", lat: 47.9029, lng: 1.909, imp: 3, wiki: "Joan_of_Arc" },
  { t: "Rise of the Medici in Florence", d: "The Medici banking family became patrons and rulers of Florence, fueling the Renaissance.", y: 1434, lane: "europe", cat: "culture", lat: 43.7696, lng: 11.2558, imp: 3, wiki: "House_of_Medici" },
  { t: "Inca Road System Built", d: "The Inca constructed the Qhapaq Ñan, a vast Andean road network linking their empire.", y: 1450, lane: "americas", cat: "economy", lat: -13.16, lng: -72.54, imp: 4, wiki: "Inca_road_system" },
  { t: "Sengoku Period", d: "A century of civil war among rival warlords fragmented Japan before its reunification.", y: 1467, e: 1615, lane: "eastasia", cat: "war", lat: 35.18, lng: 136.9, imp: 3, wiki: "Sengoku_period" },
  { t: "Fall of Granada Ends the Reconquista", d: "The Catholic Monarchs captured Granada, completing the Christian reconquest of Iberia.", y: 1492, lane: "europe", cat: "war", lat: 37.1773, lng: -3.5986, imp: 4, wiki: "Granada_War" },
  { t: "High Renaissance Masters", d: "Leonardo, Michelangelo, and Raphael redefine European painting, sculpture, and architecture.", y: 1500, e: 1520, lane: "europe", cat: "culture", lat: 43.77, lng: 11.26, imp: 4, wiki: "High_Renaissance" },
  { t: "Guru Nanak Founds Sikhism", d: "Guru Nanak's teachings on one God and equality establish the Sikh faith in Punjab.", y: 1500, lane: "southasia", cat: "religion", lat: 31.63, lng: 74.87, imp: 4, wiki: "Guru_Nanak" },
  { t: "Safavid Empire and Shia Iran", d: "Shah Ismail I founded the Safavid dynasty and made Twelver Shia Islam the state religion of Iran.", y: 1501, e: 1736, lane: "westasia", cat: "religion", lat: 36.27, lng: 50, imp: 4, wiki: "Safavid_Iran" },
  { t: "Leonardo da Vinci Paints the Mona Lisa", d: "The Renaissance polymath Leonardo da Vinci began his celebrated portrait known as the Mona Lisa.", y: 1503, lane: "europe", cat: "culture", lat: 43.7696, lng: 11.2558, imp: 3, wiki: "Mona_Lisa" },
  { t: "Michelangelo Paints the Sistine Chapel Ceiling", d: "Michelangelo completed the fresco ceiling of the Sistine Chapel for Pope Julius II.", y: 1512, lane: "europe", cat: "culture", lat: 41.903, lng: 12.4545, imp: 3, wiki: "Sistine_Chapel_ceiling" },
  { t: "Battle of Chaldiran", d: "The Ottomans defeated the Safavids, fixing the enduring frontier between Sunni and Shia empires.", y: 1514, lane: "westasia", cat: "war", lat: 39.07, lng: 44.38, imp: 3, wiki: "Battle_of_Chaldiran" },
  { t: "Hernán Cortés Lands in Mexico", d: "Cortés began the Spanish expedition that would lead to the conquest of the Aztec Empire.", y: 1519, lane: "americas", cat: "war", lat: 19.2, lng: -96.13, imp: 4, wiki: "Spanish_conquest_of_the_Aztec_Empire" },
  { t: "Suleiman the Magnificent", d: "Under Suleiman the Ottoman Empire reached its cultural and military peak, expanding into Europe and the Middle East.", y: 1520, e: 1566, lane: "westasia", cat: "politics", lat: 41.01, lng: 28.98, imp: 4, wiki: "Suleiman_the_Magnificent" },
  { t: "Siege of Vienna", d: "The Ottoman siege of Vienna marked the empire's high-water mark in central Europe.", y: 1529, lane: "westasia", cat: "war", lat: 48.21, lng: 16.37, imp: 3, wiki: "Siege_of_Vienna" },
  { t: "Pizarro Conquers the Inca", d: "Francisco Pizarro captured Atahualpa and led the Spanish conquest of the Inca Empire in Peru.", y: 1532, lane: "americas", cat: "war", lat: -7.16, lng: -78.51, imp: 4, wiki: "Spanish_conquest_of_the_Inca_Empire" },
  { t: "Oda Nobunaga's Campaigns", d: "The warlord Oda Nobunaga began the violent reunification of Japan using firearms and reform.", y: 1534, e: 1582, lane: "eastasia", cat: "politics", lat: 35.18, lng: 136.9, imp: 3, wiki: "Oda_Nobunaga" },
  { t: "Copernicus Proposes Heliocentrism", d: "Nicolaus Copernicus published his model placing the Sun, not Earth, at the center of the cosmos.", y: 1543, lane: "europe", cat: "science", imp: 5, wiki: "De_revolutionibus_orbium_coelestium" },
  { t: "Vesalius' Human Anatomy", d: "Andreas Vesalius published De humani corporis fabrica, founding modern anatomy on dissection.", y: 1543, lane: "europe", cat: "science", lat: 45.4, lng: 12.3, imp: 4, wiki: "De_humani_corporis_fabrica" },
  { t: "Silver Discovered at Potosí", d: "The vast silver mountain of Potosí became a cornerstone of Spanish colonial wealth and global trade.", y: 1545, lane: "americas", cat: "economy", lat: -19.58, lng: -65.75, imp: 4, wiki: "Potos%C3%AD" },
  { t: "Reign of Akbar", d: "The Mughal emperor Akbar expanded the empire and pursued religious tolerance and reform.", y: 1556, e: 1605, lane: "southasia", cat: "politics", lat: 27.09, lng: 78, imp: 4, wiki: "Akbar" },
  { t: "Imjin War", d: "Japan's invasions of Korea were repelled with Ming aid and Admiral Yi's naval victories.", y: 1592, e: 1598, lane: "eastasia", cat: "war", lat: 34.86, lng: 128.42, imp: 3, wiki: "Japanese_invasions_of_Korea_(1592–1598)" },
  { t: "Shakespeare's Globe Theatre", d: "The Globe opens in London, staging premieres of Shakespeare's plays to Elizabethan audiences.", y: 1599, lane: "europe", cat: "culture", lat: 51.51, lng: -0.097, imp: 4, wiki: "Globe_Theatre" },
  { t: "Dutch East India Company", d: "The VOC became a dominant colonial and trading power across the Indonesian archipelago.", y: 1602, e: 1799, lane: "seasia", cat: "economy", lat: -6.2, lng: 106.85, imp: 4, wiki: "Dutch_East_India_Company" },
  { t: "Tokugawa Shogunate", d: "Tokugawa Ieyasu established a shogunate that brought over 250 years of peace and isolation.", y: 1603, e: 1868, lane: "eastasia", cat: "politics", lat: 35.68, lng: 139.76, imp: 4, wiki: "Tokugawa_shogunate" },
  { t: "Willem Janszoon Reaches Australia", d: "The Dutch navigator made the first documented European landing on the Australian continent.", y: 1606, lane: "seasia", cat: "exploration", lat: -12.5, lng: 141.8, imp: 3, wiki: "Willem_Janszoon" },
  { t: "Founding of Jamestown", d: "English settlers established Jamestown in Virginia, the first permanent English colony in North America.", y: 1607, lane: "americas", cat: "exploration", lat: 37.21, lng: -76.78, imp: 4, wiki: "Jamestown,_Virginia" },
  { t: "Galileo's Telescope", d: "Galileo turned an improved telescope skyward, discovering Jupiter's moons and lunar craters.", y: 1610, lane: "europe", cat: "science", lat: 45.4, lng: 11.9, imp: 5, wiki: "Galileo_Galilei" },
  { t: "Thirty Years' War", d: "A devastating religious and political war engulfed the Holy Roman Empire and much of Europe.", y: 1618, e: 1648, lane: "europe", cat: "war", imp: 4, wiki: "Thirty_Years'_War" },
  { t: "Mayflower and Plymouth Colony", d: "Pilgrims aboard the Mayflower founded Plymouth Colony and signed the Mayflower Compact.", y: 1620, lane: "americas", cat: "exploration", lat: 41.96, lng: -70.66, imp: 4, wiki: "Mayflower" },
  { t: "Harvey Describes Blood Circulation", d: "William Harvey demonstrated that the heart pumps blood in a continuous circuit through the body.", y: 1628, lane: "europe", cat: "science", lat: 51.5, lng: -0.1, imp: 4, wiki: "William_Harvey" },
  { t: "Sakoku Isolation Policy", d: "Japan sealed itself from most foreign contact for over two centuries under Tokugawa edicts.", y: 1633, e: 1853, lane: "eastasia", cat: "politics", lat: 32.74, lng: 129.87, imp: 3, wiki: "Sakoku" },
  { t: "English Civil War", d: "Parliamentarians and Royalists fought over governance, ending with the execution of Charles I.", y: 1642, e: 1651, lane: "europe", cat: "war", lat: 51.5074, lng: -0.1278, imp: 3, wiki: "English_Civil_War" },
  { t: "Peace of Westphalia", d: "Treaties ending the Thirty Years' War established the modern system of sovereign states.", y: 1648, lane: "europe", cat: "politics", lat: 52, lng: 7.6, imp: 4, wiki: "Peace_of_Westphalia" },
  { t: "Maratha Empire Rises", d: "Shivaji founded a Hindu Maratha state that grew to dominate much of 18th-century India.", y: 1674, e: 1818, lane: "southasia", cat: "politics", lat: 18.52, lng: 73.85, imp: 3, wiki: "Maratha_Empire" },
  { t: "Battle of Vienna 1683", d: "A Polish-Habsburg relief force broke the Ottoman siege, beginning the empire's long retreat from Europe.", y: 1683, lane: "westasia", cat: "war", lat: 48.21, lng: 16.37, imp: 4, wiki: "Battle_of_Vienna" },
  { t: "Invention of Calculus", d: "Newton and Leibniz independently developed calculus, the mathematics of continuous change.", y: 1687, lane: "europe", cat: "science", lat: 52.2, lng: 0.1, imp: 5, wiki: "Calculus" },
  { t: "Glorious Revolution", d: "William of Orange deposed James II, establishing constitutional monarchy in England.", y: 1688, lane: "europe", cat: "politics", lat: 51.5074, lng: -0.1278, imp: 4, wiki: "Glorious_Revolution" },
  { t: "Bach's Baroque Music", d: "Johann Sebastian Bach composes masterworks that crown the Baroque era of Western music.", y: 1721, lane: "europe", cat: "culture", lat: 51.34, lng: 12.37, imp: 4, wiki: "Johann_Sebastian_Bach" },
  { t: "Linnaean Taxonomy", d: "Carl Linnaeus introduced binomial nomenclature, the systematic naming of living organisms.", y: 1735, lane: "europe", cat: "science", lat: 59.9, lng: 17.6, imp: 4, wiki: "Carl_Linnaeus" },
  { t: "The Enlightenment", d: "Philosophers champion reason, deism, and religious tolerance, reshaping European thought.", y: 1750, lane: "europe", cat: "religion", lat: 48.85, lng: 2.35, imp: 4, wiki: "Age_of_Enlightenment" },
  { t: "Franklin's Kite Experiment", d: "Benjamin Franklin's experiments established that lightning is electrical, advancing the study of electricity.", y: 1752, lane: "americas", cat: "science", lat: 39.9, lng: -75.2, imp: 4, wiki: "Kite_experiment" },
  { t: "Seven Years' War", d: "A global conflict among Europe's great powers reshaped colonial empires across the world.", y: 1756, e: 1763, lane: "europe", cat: "war", imp: 4, wiki: "Seven_Years'_War" },
  { t: "Battle of Plassey", d: "The British East India Company defeated Bengal's nawab, beginning British dominance in India.", y: 1757, lane: "southasia", cat: "war", lat: 23.8, lng: 88.25, imp: 4, wiki: "Battle_of_Plassey" },
  { t: "Battles of Lexington and Concord", d: "The first military engagements of the American Revolutionary War were fought in Massachusetts.", y: 1775, lane: "americas", cat: "war", lat: 42.45, lng: -71.23, imp: 4, wiki: "Battles_of_Lexington_and_Concord" },
  { t: "Haitian Revolution", d: "Enslaved people overthrew French rule to establish Haiti, the first Black-led republic in the Americas.", y: 1791, e: 1804, lane: "americas", cat: "war", lat: 18.97, lng: -72.29, imp: 5, wiki: "Haitian_Revolution" },
  { t: "Hawaiian Kingdom Founded", d: "Kamehameha I unified the Hawaiian Islands into a single kingdom after years of warfare.", y: 1795, e: 1893, lane: "seasia", cat: "politics", lat: 19.7, lng: -155.5, imp: 3, wiki: "Hawaiian_Kingdom" },
  { t: "Jenner's Smallpox Vaccine", d: "Edward Jenner demonstrated vaccination using cowpox to protect against smallpox, founding immunology.", y: 1796, lane: "europe", cat: "science", lat: 51.7, lng: -2.3, imp: 5, wiki: "Smallpox_vaccine" },
  { t: "Volta's Electric Battery", d: "Alessandro Volta invented the voltaic pile, the first device to produce a steady electric current.", y: 1800, lane: "europe", cat: "science", lat: 45.8, lng: 9.1, imp: 5, wiki: "Voltaic_pile" },
  { t: "Louisiana Purchase", d: "The United States bought vast French territory, doubling the size of the young nation.", y: 1803, lane: "americas", cat: "politics", lat: 38.63, lng: -90.2, imp: 4, wiki: "Louisiana_Purchase" },
  { t: "Muhammad Ali Modernizes Egypt", d: "Muhammad Ali Pasha founded a dynasty and transformed Egypt into a modern regional power.", y: 1805, e: 1848, lane: "africa", cat: "politics", lat: 30.05, lng: 31.26, imp: 3, wiki: "Muhammad_Ali_of_Egypt" },
  { t: "Bolívar's Independence Campaigns", d: "Simón Bolívar led military campaigns liberating much of South America from Spanish rule.", y: 1813, e: 1825, lane: "americas", cat: "war", lat: 7.9, lng: -72.5, imp: 4, wiki: "Sim%C3%B3n_Bol%C3%ADvar" },
  { t: "Battle of Waterloo", d: "A coalition led by Wellington and Blucher defeated Napoleon, ending the Napoleonic Wars.", y: 1815, lane: "europe", cat: "war", lat: 50.6803, lng: 4.4125, imp: 5, wiki: "Battle_of_Waterloo" },
  { t: "Congress of Vienna", d: "European powers redrew the continent's map and balance of power after the Napoleonic Wars.", y: 1815, lane: "europe", cat: "politics", lat: 48.2082, lng: 16.3738, imp: 4, wiki: "Congress_of_Vienna" },
  { t: "Brazilian Independence", d: "Pedro I declared Brazil independent from Portugal, founding the Empire of Brazil.", y: 1822, lane: "americas", cat: "politics", lat: -23.55, lng: -46.63, imp: 4, wiki: "Independence_of_Brazil" },
  { t: "Beethoven's Ninth Symphony", d: "Ludwig van Beethoven premieres his choral Ninth Symphony, a landmark of Romantic music.", y: 1824, lane: "europe", cat: "culture", lat: 48.21, lng: 16.37, imp: 4, wiki: "Symphony_No._9_(Beethoven)" },
  { t: "Faraday's Electromagnetic Induction", d: "Michael Faraday discovered electromagnetic induction, the principle behind electric generators and motors.", y: 1831, lane: "europe", cat: "science", lat: 51.5, lng: -0.1, imp: 5, wiki: "Electromagnetic_induction" },
  { t: "Trail of Tears", d: "The US forcibly removed the Cherokee and other tribes from their homelands, causing thousands of deaths.", y: 1838, e: 1839, lane: "americas", cat: "politics", lat: 35.5, lng: -90, imp: 4, wiki: "Trail_of_Tears" },
  { t: "First Opium War", d: "Britain defeated Qing China over the opium trade, forcing open ports and ceding Hong Kong.", y: 1839, e: 1842, lane: "eastasia", cat: "war", lat: 23.13, lng: 113.26, imp: 4, wiki: "First_Opium_War" },
  { t: "Revolutions of 1848", d: "A wave of liberal and nationalist uprisings swept across many European states.", y: 1848, lane: "europe", cat: "politics", imp: 4, wiki: "Revolutions_of_1848" },
  { t: "California Gold Rush", d: "The discovery of gold at Sutter's Mill triggered mass migration and rapid growth in California.", y: 1848, e: 1855, lane: "americas", cat: "economy", lat: 38.8, lng: -120.9, imp: 3, wiki: "California_Gold_Rush" },
  { t: "Taiping Rebellion", d: "A millenarian civil war led by Hong Xiuquan killed tens of millions across southern China.", y: 1850, e: 1864, lane: "eastasia", cat: "war", lat: 32.06, lng: 118.8, imp: 4, wiki: "Taiping_Rebellion" },
  { t: "Laws of Thermodynamics", d: "Clausius and Kelvin formalized the conservation of energy and entropy, founding thermodynamics.", y: 1850, lane: "europe", cat: "science", lat: 50.9, lng: 6.9, imp: 4, wiki: "Laws_of_thermodynamics" },
  { t: "Crimean War", d: "Russia fought an alliance of Britain, France, and the Ottoman Empire over influence in the region.", y: 1853, e: 1856, lane: "europe", cat: "war", lat: 44.6167, lng: 33.525, imp: 3, wiki: "Crimean_War" },
  { t: "Indian Rebellion of 1857", d: "A widespread revolt against Company rule led Britain to impose direct crown government.", y: 1857, lane: "southasia", cat: "war", lat: 28.67, lng: 77.23, imp: 4, wiki: "Indian_Rebellion_of_1857" },
  { t: "Unification of Italy", d: "The Italian peninsula's states were unified into the Kingdom of Italy under Victor Emmanuel II.", y: 1861, lane: "europe", cat: "politics", lat: 41.9028, lng: 12.4964, imp: 4, wiki: "Italian_unification" },
  { t: "Pasteur's Germ Theory", d: "Louis Pasteur showed that microorganisms cause disease and fermentation, transforming medicine.", y: 1861, lane: "europe", cat: "science", lat: 48.9, lng: 2.3, imp: 5, wiki: "Germ_theory_of_disease" },
  { t: "Emancipation Proclamation", d: "Lincoln declared enslaved people in the Confederate states to be free during the US Civil War.", y: 1863, lane: "americas", cat: "politics", lat: 38.9, lng: -77.04, imp: 5, wiki: "Emancipation_Proclamation" },
  { t: "Canadian Confederation", d: "Provinces united to form the Dominion of Canada under the British North America Act.", y: 1867, lane: "americas", cat: "politics", lat: 45.42, lng: -75.7, imp: 4, wiki: "Canadian_Confederation" },
  { t: "First Transcontinental Railroad", d: "The completion of the railroad at Promontory Summit linked the US coasts by rail.", y: 1869, lane: "americas", cat: "economy", lat: 41.62, lng: -112.55, imp: 4, wiki: "First_transcontinental_railroad" },
  { t: "Mendeleev's Periodic Table", d: "Dmitri Mendeleev arranged the chemical elements by properties, predicting undiscovered ones.", y: 1869, lane: "europe", cat: "science", lat: 59.9, lng: 30.3, imp: 5, wiki: "Periodic_table" },
  { t: "Unification of Germany", d: "German states unified into the German Empire proclaimed at Versailles under Prussian leadership.", y: 1871, lane: "europe", cat: "politics", lat: 48.8049, lng: 2.1204, imp: 4, wiki: "Unification_of_Germany" },
  { t: "Impressionism Emerges", d: "Monet, Renoir, and Degas break from academic art, capturing fleeting light and everyday scenes.", y: 1874, lane: "europe", cat: "culture", lat: 48.85, lng: 2.35, imp: 4, wiki: "Impressionism" },
  { t: "Bell's Telephone", d: "Alexander Graham Bell patented the telephone, enabling voice transmission over electrical wires.", y: 1876, lane: "americas", cat: "science", lat: 42.4, lng: -71.1, imp: 5, wiki: "Telephone" },
  { t: "Koch's Postulates", d: "Robert Koch identified the bacteria causing tuberculosis and cholera, cementing germ theory.", y: 1882, lane: "europe", cat: "science", lat: 52.5, lng: 13.4, imp: 4, wiki: "Robert_Koch" },
  { t: "Brazil Abolishes Slavery", d: "The Lei Áurea ended slavery in Brazil, the last country in the Americas to do so.", y: 1888, lane: "americas", cat: "politics", lat: -22.9, lng: -43.18, imp: 4, wiki: "Lei_%C3%81urea" },
  { t: "Discovery of X-rays", d: "Wilhelm Rontgen discovered X-rays, enabling imaging of the body's interior without surgery.", y: 1895, lane: "europe", cat: "science", lat: 49.8, lng: 9.9, imp: 5, wiki: "X-ray" },
  { t: "First Films Screened", d: "The Lumiere brothers hold the first public projected film screenings, launching cinema.", y: 1895, lane: "europe", cat: "culture", lat: 45.76, lng: 4.83, imp: 4, wiki: "Auguste_and_Louis_Lumi%C3%A8re" },
  { t: "Curie and Radioactivity", d: "Marie and Pierre Curie discovered polonium and radium, pioneering the study of radioactivity.", y: 1898, lane: "europe", cat: "science", lat: 48.9, lng: 2.3, imp: 5, wiki: "Marie_Curie" },
  { t: "Boxer Rebellion", d: "An anti-foreign uprising in north China was crushed by an eight-nation alliance.", y: 1899, e: 1901, lane: "eastasia", cat: "war", lat: 39.9, lng: 116.4, imp: 3, wiki: "Boxer_Rebellion" },
  { t: "Marconi's Wireless Telegraphy", d: "Guglielmo Marconi transmitted radio signals across the Atlantic, launching wireless communication.", y: 1901, lane: "europe", cat: "science", lat: 50.1, lng: -5.7, imp: 5, wiki: "Guglielmo_Marconi" },
  { t: "Russo-Japanese War", d: "Japan's victory over Russia marked the first major Asian defeat of a European power.", y: 1904, e: 1905, lane: "eastasia", cat: "war", lat: 38.9, lng: 121.6, imp: 4, wiki: "Russo-Japanese_War" },
  { t: "Einstein's Theory of Relativity", d: "Albert Einstein published special and later general relativity, reshaping physics of space and time.", y: 1905, e: 1915, lane: "europe", cat: "science", lat: 46.9, lng: 7.4, imp: 5, wiki: "Theory_of_relativity" },
  { t: "Discovery of Oil in Persia", d: "The first major Middle Eastern oil strike at Masjed Soleyman launched the region's petroleum era.", y: 1908, lane: "westasia", cat: "economy", lat: 31.94, lng: 49.3, imp: 4, wiki: "Masjed_Soleyman" },
  { t: "Mexican Revolution", d: "A decade of armed struggle overthrew Porfirio Díaz and reshaped Mexican politics and society.", y: 1910, e: 1920, lane: "americas", cat: "war", lat: 19.43, lng: -99.13, imp: 4, wiki: "Mexican_Revolution" },
  { t: "Xinhai Revolution", d: "The 1911 Revolution overthrew the Qing dynasty and ended over two millennia of imperial rule.", y: 1911, lane: "eastasia", cat: "politics", lat: 30.58, lng: 114.3, imp: 5, wiki: "1911_Revolution" },
  { t: "Panama Canal Opens", d: "The completed canal connected the Atlantic and Pacific oceans, transforming global shipping.", y: 1914, lane: "americas", cat: "economy", lat: 9.08, lng: -79.68, imp: 4, wiki: "Panama_Canal" },
  { t: "Russian Revolution", d: "The Bolsheviks overthrew the provisional government, establishing Soviet rule in Russia.", y: 1917, lane: "europe", cat: "politics", lat: 59.9375, lng: 30.3086, imp: 5, wiki: "Russian_Revolution" },
  { t: "Birth of Jazz", d: "African American musicians in New Orleans blend blues and ragtime into jazz.", y: 1917, lane: "americas", cat: "culture", lat: 29.95, lng: -90.07, imp: 4, wiki: "Jazz" },
  { t: "Fleming Discovers Penicillin", d: "Alexander Fleming discovered penicillin, the first antibiotic, revolutionizing the treatment of infection.", y: 1928, lane: "europe", cat: "science", lat: 51.5, lng: -0.2, imp: 5, wiki: "Penicillin" },
  { t: "Wall Street Crash of 1929", d: "A catastrophic stock market collapse helped trigger the global Great Depression.", y: 1929, lane: "americas", cat: "economy", lat: 40.71, lng: -74.01, imp: 5, wiki: "Wall_Street_Crash_of_1929" },
  { t: "Hollywood's Golden Age", d: "The American studio system makes Hollywood the global capital of film production.", y: 1930, e: 1959, lane: "americas", cat: "culture", lat: 34.09, lng: -118.33, imp: 3, wiki: "Classical_Hollywood_cinema" },
  { t: "Founding of Saudi Arabia", d: "Ibn Saud unified the Arabian Peninsula tribes into the Kingdom of Saudi Arabia.", y: 1932, lane: "westasia", cat: "politics", lat: 24.71, lng: 46.68, imp: 4, wiki: "Saudi_Arabia" },
  { t: "The Long March", d: "Communist forces made a strategic 9,000-km retreat, elevating Mao Zedong to leadership.", y: 1934, e: 1935, lane: "eastasia", cat: "war", lat: 26.6, lng: 106.7, imp: 4, wiki: "Long_March" },
  { t: "Spanish Civil War", d: "Nationalist forces under Franco defeated the Republic in a war that presaged World War II.", y: 1936, e: 1939, lane: "europe", cat: "war", lat: 40.4168, lng: -3.7038, imp: 3, wiki: "Spanish_Civil_War" },
  { t: "Bretton Woods System", d: "Allied nations set up fixed exchange rates and the IMF and World Bank, ordering postwar finance.", y: 1944, lane: "americas", cat: "economy", lat: 44.3, lng: -71.5, imp: 5, wiki: "Bretton_Woods_system" },
  { t: "Atomic Bombings of Japan", d: "The US detonated atomic bombs over Hiroshima and Nagasaki, hastening Japan's WWII surrender.", y: 1945, lane: "eastasia", cat: "war", lat: 34.39, lng: 132.45, imp: 5, wiki: "Atomic_bombings_of_Hiroshima_and_Nagasaki" },
  { t: "Partition of India", d: "British India was divided into India and Pakistan, triggering mass migration and violence.", y: 1947, lane: "southasia", cat: "politics", lat: 31, lng: 74, imp: 5, wiki: "Partition_of_India" },
  { t: "Invention of the Transistor", d: "Bell Labs physicists invented the transistor, the building block of all modern electronics.", y: 1947, lane: "americas", cat: "science", lat: 40.7, lng: -74.4, imp: 5, wiki: "Transistor" },
  { t: "Egyptian Revolution of 1952", d: "Free Officers led by Nasser overthrew the monarchy, ending British influence and reshaping Arab politics.", y: 1952, lane: "africa", cat: "politics", lat: 30.05, lng: 31.26, imp: 4, wiki: "Egyptian_revolution_of_1952" },
  { t: "Cuban Revolution", d: "Fidel Castro's forces overthrew Batista, establishing a socialist state in Cuba.", y: 1953, e: 1959, lane: "americas", cat: "war", lat: 23.13, lng: -82.38, imp: 4, wiki: "Cuban_Revolution" },
  { t: "Rise of Rock and Roll", d: "Artists like Elvis Presley and Chuck Berry fuse rhythm and blues into a youth-driven genre.", y: 1955, lane: "americas", cat: "culture", lat: 35.15, lng: -90.05, imp: 3, wiki: "Rock_and_roll" },
  { t: "Suez Crisis", d: "Nasser's nationalization of the Suez Canal triggered an Anglo-French-Israeli invasion and a Cold War standoff.", y: 1956, lane: "africa", cat: "war", lat: 30.03, lng: 32.55, imp: 4, wiki: "Suez_Crisis" },
  { t: "Treaty of Rome Founds the EEC", d: "Six nations signed the Treaty of Rome, creating the European Economic Community.", y: 1957, lane: "europe", cat: "economy", lat: 41.9028, lng: 12.4964, imp: 4, wiki: "Treaty_of_Rome" },
  { t: "The Integrated Circuit", d: "Kilby and Noyce independently invented the integrated circuit, enabling the microelectronics era.", y: 1958, lane: "americas", cat: "science", lat: 32.8, lng: -96.8, imp: 5, wiki: "Integrated_circuit" },
  { t: "Second Vatican Council", d: "The Catholic Church modernizes its liturgy and outlook, embracing dialogue with the modern world.", y: 1962, e: 1965, lane: "europe", cat: "religion", lat: 41.9, lng: 12.45, imp: 4, wiki: "Second_Vatican_Council" },
  { t: "March on Washington", d: "Martin Luther King Jr. delivered his 'I Have a Dream' speech during the civil rights march.", y: 1963, lane: "americas", cat: "politics", lat: 38.89, lng: -77.05, imp: 4, wiki: "March_on_Washington_for_Jobs_and_Freedom" },
  { t: "Cultural Revolution", d: "Mao launched a decade of upheaval to purge rivals and reassert Maoist ideology across China.", y: 1966, e: 1976, lane: "eastasia", cat: "politics", lat: 39.9, lng: 116.4, imp: 4, wiki: "Cultural_Revolution" },
  { t: "Six-Day War", d: "Israel defeated Egypt, Jordan, and Syria, capturing the Sinai, West Bank, Gaza, and Golan Heights.", y: 1967, lane: "westasia", cat: "war", lat: 31.5, lng: 34.75, imp: 4, wiki: "Six-Day_War" },
  { t: "The Personal Computer", d: "Affordable microcomputers like the Altair and Apple II brought computing into homes and offices.", y: 1977, lane: "americas", cat: "science", lat: 37.3, lng: -122, imp: 5, wiki: "Personal_computer" },
  { t: "Iranian Revolution", d: "Mass protests overthrew the Shah, and Ayatollah Khomeini established an Islamic Republic in Iran.", y: 1979, lane: "westasia", cat: "politics", lat: 35.69, lng: 51.39, imp: 5, wiki: "Iranian_Revolution" },
  { t: "Voyager Grand Tour", d: "The Voyager probes return the first close-up images of the outer planets and their moons.", y: 1979, e: 1989, lane: "cosmos", cat: "cosmic", imp: 4, wiki: "Voyager_program" },
  { t: "The Polymerase Chain Reaction", d: "Kary Mullis devised PCR, a method to amplify DNA that transformed genetics and diagnostics.", y: 1983, lane: "americas", cat: "science", lat: 37.5, lng: -122.3, imp: 5, wiki: "Polymerase_chain_reaction" },
  { t: "Tiananmen Square Protests", d: "Student-led democracy protests in Beijing were suppressed by the military in June 1989.", y: 1989, lane: "eastasia", cat: "politics", lat: 39.9, lng: 116.39, imp: 4, wiki: "1989_Tiananmen_Square_protests_and_massacre" },
  { t: "Dissolution of the Soviet Union", d: "The USSR formally dissolved into fifteen independent republics, ending the Cold War era.", y: 1991, lane: "europe", cat: "politics", lat: 55.7558, lng: 37.6173, imp: 5, wiki: "Dissolution_of_the_Soviet_Union" },
  { t: "Maastricht Treaty Creates the EU", d: "European states signed the Maastricht Treaty, establishing the European Union and a path to the euro.", y: 1992, lane: "europe", cat: "politics", lat: 50.8514, lng: 5.691, imp: 4, wiki: "Maastricht_Treaty" },
  { t: "Rwandan Genocide", d: "Extremist Hutu forces killed roughly 800,000 Tutsi and moderate Hutu over about a hundred days.", y: 1994, lane: "africa", cat: "war", lat: -1.94, lng: 30.06, imp: 4, wiki: "Rwandan_genocide" },
  { t: "The Global Positioning System", d: "The US completed the GPS satellite constellation, providing global positioning and timing.", y: 1995, lane: "global", cat: "science", imp: 5, wiki: "Global_Positioning_System" },
  { t: "Hubble Deep Field", d: "The Hubble Space Telescope images thousands of distant galaxies in a tiny patch of sky.", y: 1995, lane: "cosmos", cat: "cosmic", imp: 4, wiki: "Hubble_Deep_Field" },
  { t: "Comet Hale-Bopp", d: "One of the brightest comets of the century is visible to the naked eye for a record 18 months.", y: 1997, lane: "cosmos", cat: "cosmic", imp: 3, wiki: "Comet_Hale%E2%80%93Bopp" },
  { t: "Launch of the Euro", d: "The euro was introduced as a shared currency, unifying much of Europe under a single money.", y: 1999, lane: "europe", cat: "economy", lat: 50.1, lng: 8.7, imp: 4, wiki: "Euro" },
  { t: "September 11 Attacks", d: "Coordinated terrorist attacks struck New York and Washington, reshaping US and global politics.", y: 2001, lane: "americas", cat: "war", lat: 40.71, lng: -74.01, imp: 5, wiki: "September_11_attacks" },
  { t: "The Internet Meme Era", d: "Digital culture spreads shared images and ideas at unprecedented speed across the web.", y: 2005, lane: "global", cat: "culture", imp: 2, wiki: "Internet_meme" },
  { t: "The 2008 Financial Crisis", d: "A collapse in mortgage-backed securities triggered a global banking crisis and deep recession.", y: 2008, lane: "global", cat: "economy", imp: 5, wiki: "2007%E2%80%932008_financial_crisis" },
  { t: "Creation of Bitcoin", d: "An anonymous developer launched Bitcoin, the first decentralized cryptocurrency and blockchain.", y: 2009, lane: "global", cat: "economy", imp: 4, wiki: "Bitcoin" },
  { t: "mRNA Vaccines", d: "mRNA vaccines against COVID-19 were deployed at scale, validating a new platform for immunization.", y: 2020, lane: "global", cat: "science", imp: 5, wiki: "MRNA_vaccine" },
  { t: "JWST First Images", d: "The James Webb Space Telescope releases its first deep-field images of the early universe.", y: 2022, lane: "cosmos", cat: "cosmic", imp: 4, wiki: "James_Webb_Space_Telescope" },

  // ── More events: modern era, science, and deep-time fill ──
  { t: "Local Group Assembles", d: "The gravitationally bound cluster of galaxies including the Milky Way and Andromeda takes shape.", y: -13000000000, lane: "cosmos", cat: "cosmic", imp: 3, wiki: "Local_Group" },
  { t: "Oort Cloud and Kuiper Belt Form", d: "Icy leftovers of planet formation settle into distant reservoirs of comets ringing the Solar System.", y: -4600000000, lane: "cosmos", cat: "cosmic", imp: 2, wiki: "Oort_cloud" },
  { t: "The Sun Joins the Main Sequence", d: "The young Sun begins steady hydrogen fusion in its core, entering its long stable phase.", y: -4570000000, lane: "cosmos", cat: "cosmic", imp: 3, wiki: "Sun" },
  { t: "Late Heavy Bombardment", d: "A surge of asteroid and comet impacts pummels the inner planets and the young Moon.", y: -4100000000, e: -3800000000, lane: "cosmos", cat: "cosmic", imp: 3, wiki: "Late_Heavy_Bombardment" },
  { t: "First Continents Form", d: "Stable cratons of continental crust emerge from Earth's early ocean-covered surface.", y: -4000000000, lane: "earth", cat: "nature", imp: 3, wiki: "Craton" },
  { t: "Banded Iron Formations", d: "Iron-rich seas lay down vast striped rock beds as early oxygen precipitates dissolved iron.", y: -2500000000, lane: "earth", cat: "nature", imp: 3, wiki: "Banded_iron_formation" },
  { t: "Huronian Glaciation", d: "One of Earth's earliest and longest ice ages, likely triggered by rising atmospheric oxygen.", y: -2400000000, e: -2100000000, lane: "earth", cat: "nature", imp: 3, wiki: "Huronian_glaciation" },
  { t: "The Ediacaran Biota", d: "Earth's first large, complex, soft-bodied multicellular organisms flourish on the seafloor.", y: -600000000, lane: "earth", cat: "biology", imp: 3, wiki: "Ediacaran_biota" },
  { t: "First Vertebrates", d: "Early jawless fish evolve backbones, the ancestors of all later vertebrate life.", y: -525000000, lane: "earth", cat: "biology", imp: 4, wiki: "Vertebrate" },
  { t: "Tetrapods Move onto Land", d: "Lobe-finned fish evolve into four-limbed animals that crawl from water onto the shore.", y: -375000000, lane: "earth", cat: "biology", imp: 4, wiki: "Tetrapod" },
  { t: "First Amniotes", d: "Vertebrates evolve the amniotic egg, freeing reproduction from water and enabling life fully on land.", y: -312000000, lane: "earth", cat: "biology", imp: 3, wiki: "Amniote" },
  { t: "Carboniferous Rainforest Collapse", d: "Sprawling coal-forming rainforests fragment amid a drying climate, reshaping land ecosystems.", y: -305000000, lane: "earth", cat: "nature", imp: 3, wiki: "Carboniferous_rainforest_collapse" },
  { t: "First Birds: Archaeopteryx", d: "Feathered, dinosaur-like Archaeopteryx bridges reptiles and birds in the Late Jurassic.", y: -150000000, lane: "earth", cat: "biology", imp: 4, wiki: "Archaeopteryx" },
  { t: "The Deccan Traps Erupt", d: "Massive volcanic outpourings in India flood vast areas with lava around the dinosaurs' extinction.", y: -66000000, lane: "southasia", cat: "nature", lat: 18.5, lng: 73.9, imp: 3, wiki: "Deccan_Traps" },
  { t: "The Azolla Event", d: "Blooms of freshwater ferns bury huge amounts of carbon, helping cool the hot early Cenozoic climate.", y: -49000000, lane: "earth", cat: "nature", imp: 2, wiki: "Azolla_event" },
  { t: "Messinian Salinity Crisis", d: "The Mediterranean nearly dries up as it is cut off from the Atlantic, leaving thick salt deposits.", y: -5960000, e: -5330000, lane: "europe", cat: "nature", lat: 37, lng: 15, imp: 2, wiki: "Messinian_salinity_crisis" },
  { t: "Lucy and Australopithecus", d: "Lucy, a bipedal Australopithecus afarensis, walks upright in East Africa millions of years ago.", y: -3200000, lane: "africa", cat: "biology", lat: 11.1, lng: 40.6, imp: 4, wiki: "Lucy_(Australopithecus)" },
  { t: "First Stone Tools: Oldowan", d: "Early hominins strike sharp flakes from stone cores, the oldest widespread toolmaking tradition.", y: -2600000, lane: "africa", cat: "culture", lat: -3, lng: 35.4, imp: 4, wiki: "Oldowan" },
  { t: "Neanderthals Appear", d: "Homo neanderthalensis emerges in Ice Age Europe and western Asia, adapted to cold climates.", y: -400000, lane: "europe", cat: "biology", imp: 4, wiki: "Neanderthal" },
  { t: "The Denisovans", d: "A distinct archaic human lineage lives across Asia, known mainly from DNA and a few fossils.", y: -300000, lane: "eastasia", cat: "biology", lat: 51.4, lng: 84.7, imp: 3, wiki: "Denisovan" },
  { t: "Quaternary Megafauna Extinction", d: "Mammoths, giant sloths and other large Ice Age animals die out amid climate change and human hunting.", y: -50000, e: -10000, lane: "global", cat: "biology", imp: 4, wiki: "Quaternary_extinction_event" },
  { t: "Oldest Cave Art in Europe", d: "Red disks and hand stencils in Spain's El Castillo cave rank among Europe's earliest paintings.", y: -40800, lane: "europe", cat: "culture", lat: 43.3, lng: -3.9, imp: 3, wiki: "Cave_of_El_Castillo" },
  { t: "Earliest Figurative Cave Art", d: "Painters in Borneo depict animals on cave walls in some of the oldest known figurative art.", y: -40000, lane: "seasia", cat: "culture", lat: 1.1, lng: 118, imp: 3, wiki: "Lubang_Jeriji_Saléh" },
  { t: "Earliest Pottery", d: "Hunter-gatherers in East Asia fire the world's oldest known clay vessels at Xianrendong Cave.", y: -18000, lane: "eastasia", cat: "culture", lat: 28.8, lng: 116.6, imp: 3, wiki: "Xianrendong_Cave" },
  { t: "Dogs Are Domesticated", d: "Wolves become the first domesticated animal, evolving into dogs alongside human hunter-gatherers.", y: -15000, lane: "global", cat: "biology", imp: 4, wiki: "Origin_of_the_domestic_dog" },
  { t: "Carnac Stones Erected", d: "Thousands of standing stones are aligned across Brittany in one of Europe's largest megalithic sites.", y: -4500, lane: "europe", cat: "culture", lat: 47.6, lng: -3.08, imp: 2, wiki: "Carnac_stones" },
  { t: "The Sahara Dries Out", d: "The African Humid Period ends and a once-green Sahara turns to desert, reshaping human migration.", y: -3500, lane: "africa", cat: "nature", lat: 23, lng: 12, imp: 3, wiki: "African_humid_period" },
  { t: "Newgrange Passage Tomb", d: "A vast Neolithic mound in Ireland is built to align with sunrise on the winter solstice.", y: -3200, lane: "europe", cat: "culture", lat: 53.69, lng: -6.47, imp: 3, wiki: "Newgrange" },
  { t: "Late Bronze Age Collapse", d: "Powerful eastern Mediterranean civilizations fall in quick succession amid war, drought and upheaval.", y: -1200, e: -1150, lane: "westasia", cat: "culture", lat: 35, lng: 33, imp: 4, wiki: "Late_Bronze_Age_collapse" },
  { t: "Zhang Heng's Seismometer", d: "Han polymath builds a bronze instrument that detects the direction of distant earthquakes.", y: 132, lane: "eastasia", cat: "science", lat: 34.6, lng: 112.4, imp: 3, wiki: "Zhang_Heng" },
  { t: "Aryabhata's Astronomy and Mathematics", d: "The Aryabhatiya sets out place-value decimals, a sine table, and Earth's daily rotation.", y: 499, lane: "southasia", cat: "science", lat: 25.6, lng: 85.1, imp: 4, wiki: "Aryabhata" },
  { t: "Brahmagupta's Rules for Zero", d: "Brahmasphutasiddhanta gives the first rules for arithmetic with zero and negative numbers.", y: 628, lane: "southasia", cat: "science", lat: 25, lng: 72.3, imp: 4, wiki: "Brahmagupta" },
  { t: "Bi Sheng's Movable Type", d: "Song artisan invents reusable ceramic movable-type printing, centuries before Gutenberg.", y: 1040, lane: "eastasia", cat: "science", lat: 34.7, lng: 113.6, imp: 4, wiki: "Bi_Sheng" },
  { t: "Napier Invents Logarithms", d: "John Napier publishes logarithm tables, turning multiplication into addition for calculators.", y: 1614, lane: "europe", cat: "science", lat: 55.9, lng: -3.2, imp: 3, wiki: "John_Napier" },
  { t: "Leeuwenhoek Observes Microorganisms", d: "Using single-lens microscopes, the Delft draper first sees bacteria and protists he calls animalcules.", y: 1676, lane: "europe", cat: "science", lat: 52, lng: 4.4, imp: 4, wiki: "Antonie_van_Leeuwenhoek" },
  { t: "Great Comet of 1680", d: "Kirch's Comet blazes across the sky and later helps Newton test his theory of gravity.", y: 1680, lane: "cosmos", cat: "cosmic", imp: 2, wiki: "Great_Comet_of_1680" },
  { t: "Discovery of Uranus", d: "William Herschel spots the first planet found with a telescope, doubling the known Solar System.", y: 1781, lane: "europe", cat: "science", lat: 51.4, lng: -2.4, imp: 3, wiki: "Uranus" },
  { t: "Lavoisier and the Chemical Revolution", d: "Lavoisier names oxygen, overturns phlogiston, and grounds chemistry in conservation of mass.", y: 1789, lane: "europe", cat: "science", lat: 48.9, lng: 2.3, imp: 4, wiki: "Chemical_revolution" },
  { t: "Dalton's Atomic Theory", d: "John Dalton argues matter is made of indivisible atoms with fixed relative weights per element.", y: 1808, lane: "europe", cat: "science", lat: 53.5, lng: -2.2, imp: 4, wiki: "John_Dalton" },
  { t: "Great Comet of 1811", d: "A brilliant comet stays visible to the naked eye for months across the Northern Hemisphere.", y: 1811, lane: "cosmos", cat: "cosmic", imp: 2, wiki: "Great_Comet_of_1811" },
  { t: "Wohler Synthesizes Urea", d: "Friedrich Wohler makes an organic compound from inorganic salts, blurring the living/nonliving line.", y: 1828, lane: "europe", cat: "science", lat: 52.4, lng: 9.7, imp: 4, wiki: "Wöhler_synthesis" },
  { t: "Babbage's Analytical Engine", d: "Charles Babbage designs a programmable mechanical computer; Ada Lovelace writes its first algorithm.", y: 1837, lane: "europe", cat: "science", lat: 51.5, lng: -0.13, imp: 4, wiki: "Analytical_Engine" },
  { t: "Cell Theory", d: "Schleiden and Schwann conclude that all plants and animals are built from cells.", y: 1839, lane: "europe", cat: "science", lat: 52.5, lng: 13.4, imp: 4, wiki: "Cell_theory" },
  { t: "Great Comet of 1843", d: "A sungrazing comet develops one of the longest tails ever recorded, visible even in daylight.", y: 1843, lane: "cosmos", cat: "cosmic", imp: 2, wiki: "Great_Comet_of_1843" },
  { t: "First Public Ether Anesthesia", d: "A painless operation under ether at Massachusetts General launches modern surgical anesthesia.", y: 1846, lane: "americas", cat: "science", lat: 42.36, lng: -71.07, imp: 4, wiki: "Ether_Day" },
  { t: "Boole's Laws of Thought", d: "George Boole turns logic into algebra, laying the foundation for digital circuits and computing.", y: 1854, lane: "europe", cat: "science", lat: 51.9, lng: -8.5, imp: 4, wiki: "George_Boole" },
  { t: "Maxwell's Equations Unify Electromagnetism", d: "Maxwell's field theory unites electricity, magnetism, and light as electromagnetic waves.", y: 1865, lane: "europe", cat: "science", lat: 51.5, lng: -0.12, imp: 5, wiki: "A_Dynamical_Theory_of_the_Electromagnetic_Field" },
  { t: "Kekule's Benzene Ring", d: "August Kekule proposes benzene's ring structure, a cornerstone of organic chemistry.", y: 1865, lane: "europe", cat: "science", lat: 51.05, lng: 3.73, imp: 3, wiki: "August_Kekulé" },
  { t: "Mendel's Laws of Inheritance", d: "Gregor Mendel's pea experiments reveal the discrete units of heredity we now call genes.", y: 1866, lane: "europe", cat: "science", lat: 49.2, lng: 16.6, imp: 5, wiki: "Gregor_Mendel" },
  { t: "Michelson-Morley Experiment", d: "The null result finds no luminiferous ether, opening the road to special relativity.", y: 1887, lane: "americas", cat: "science", lat: 41.5, lng: -81.6, imp: 4, wiki: "Michelson–Morley_experiment" },
  { t: "Thomson Discovers the Electron", d: "J. J. Thomson's cathode-ray work reveals the electron, the first known subatomic particle.", y: 1897, lane: "europe", cat: "science", lat: 52.2, lng: 0.12, imp: 4, wiki: "J._J._Thomson" },
  { t: "Planck Introduces the Quantum", d: "To explain black-body radiation, Max Planck proposes energy comes in discrete quanta.", y: 1900, lane: "europe", cat: "science", lat: 52.5, lng: 13.4, imp: 5, wiki: "Planck's_law" },
  { t: "Discovery of Blood Groups", d: "Karl Landsteiner identifies the ABO blood types, making safe transfusions possible.", y: 1901, lane: "europe", cat: "science", lat: 48.2, lng: 16.4, imp: 3, wiki: "Karl_Landsteiner" },
  { t: "Bakelite, the First Plastic", d: "Leo Baekeland creates the first fully synthetic plastic, launching the age of polymers.", y: 1907, lane: "americas", cat: "science", lat: 40.9, lng: -73.9, imp: 4, wiki: "Bakelite" },
  { t: "The Haber Process", d: "Fritz Haber fixes atmospheric nitrogen into ammonia, enabling synthetic fertilizer at scale.", y: 1909, lane: "europe", cat: "science", lat: 49, lng: 8.4, imp: 5, wiki: "Haber_process" },
  { t: "Rediscovery of Machu Picchu", d: "Hiram Bingham brought the Inca mountain citadel of Machu Picchu to global attention.", y: 1911, lane: "americas", cat: "exploration", lat: -13.16, lng: -72.54, imp: 2, wiki: "Machu_Picchu" },
  { t: "Rutherford's Nuclear Atom", d: "Gold-foil scattering shows the atom has a tiny dense nucleus surrounded by empty space.", y: 1911, lane: "europe", cat: "science", lat: 53.5, lng: -2.2, imp: 4, wiki: "Geiger–Marsden_experiments" },
  { t: "Balkan Wars", d: "Balkan states seized most remaining Ottoman land in Europe, then fought over the spoils.", y: 1912, e: 1913, lane: "europe", cat: "war", lat: 41, lng: 21.9, imp: 3, wiki: "Balkan_Wars" },
  { t: "Sinking of the Titanic", d: "The 'unsinkable' liner struck an iceberg on its maiden voyage, killing over 1,500 people.", y: 1912, lane: "global", cat: "exploration", lat: 41.73, lng: -49.95, imp: 3, wiki: "Sinking_of_the_Titanic" },
  { t: "Wegener Proposes Continental Drift", d: "Alfred Wegener argues the continents once joined and have drifted apart, foreshadowing plate tectonics.", y: 1912, lane: "europe", cat: "science", lat: 50.1, lng: 8.7, imp: 4, wiki: "Continental_drift" },
  { t: "Bohr Model of the Atom", d: "Niels Bohr quantizes electron orbits, explaining atomic spectra and stability.", y: 1913, lane: "europe", cat: "science", lat: 55.7, lng: 12.6, imp: 4, wiki: "Bohr_model" },
  { t: "Armenian Genocide", d: "The Ottoman Empire systematically deported and killed roughly a million Armenians.", y: 1915, e: 1916, lane: "westasia", cat: "war", lat: 39.9, lng: 41.27, imp: 4, wiki: "Armenian_genocide" },
  { t: "Easter Rising", d: "Irish republicans staged an armed rebellion in Dublin against British rule during World War I.", y: 1916, lane: "europe", cat: "war", lat: 53.35, lng: -6.26, imp: 3, wiki: "Easter_Rising" },
  { t: "Russian Civil War", d: "Bolshevik Reds fought anti-communist Whites for control of the former Russian Empire.", y: 1917, e: 1922, lane: "europe", cat: "war", lat: 55.75, lng: 37.62, imp: 4, wiki: "Russian_Civil_War" },
  { t: "Balfour Declaration", d: "Britain announced support for a Jewish national home in Palestine, shaping the region's future.", y: 1917, lane: "westasia", cat: "politics", lat: 51.5, lng: -0.12, imp: 4, wiki: "Balfour_Declaration" },
  { t: "Irish War of Independence", d: "Guerrilla war between the IRA and British forces led to the Anglo-Irish Treaty and Irish Free State.", y: 1919, e: 1921, lane: "europe", cat: "war", lat: 53.35, lng: -6.26, imp: 3, wiki: "Irish_War_of_Independence" },
  { t: "Turkish War of Independence", d: "Nationalists led by Mustafa Kemal repelled occupation and founded the Republic of Turkey.", y: 1919, e: 1923, lane: "westasia", cat: "politics", lat: 39.93, lng: 32.86, imp: 4, wiki: "Turkish_War_of_Independence" },
  { t: "Jallianwala Bagh Massacre", d: "British troops fired on a peaceful crowd in Amritsar, killing hundreds and fueling Indian nationalism.", y: 1919, lane: "southasia", cat: "politics", lat: 31.62, lng: 74.88, imp: 3, wiki: "Jallianwala_Bagh_massacre" },
  { t: "May Fourth Movement", d: "Chinese students protested the Versailles treaty, sparking new nationalism and cultural reform.", y: 1919, lane: "eastasia", cat: "politics", lat: 39.9, lng: 116.4, imp: 3, wiki: "May_Fourth_Movement" },
  { t: "Eddington Confirms General Relativity", d: "A solar-eclipse expedition measures starlight bending, vindicating Einstein's gravity.", y: 1919, lane: "africa", cat: "science", lat: 1.6, lng: 7.4, imp: 5, wiki: "Eddington_experiment" },
  { t: "Discovery of Insulin", d: "Banting and Best isolate insulin in Toronto, turning fatal diabetes into a treatable disease.", y: 1921, lane: "americas", cat: "science", lat: 43.66, lng: -79.39, imp: 5, wiki: "Insulin" },
  { t: "Discovery of Tutankhamun's Tomb", d: "Howard Carter unearthed the near-intact tomb of pharaoh Tutankhamun in Egypt's Valley of the Kings.", y: 1922, lane: "africa", cat: "exploration", lat: 25.74, lng: 32.6, imp: 3, wiki: "Tutankhamun" },
  { t: "Galaxies Beyond the Milky Way", d: "The Great Debate is settled as spiral nebulae are shown to be separate galaxies far beyond our own.", y: 1924, lane: "cosmos", cat: "cosmic", imp: 4, wiki: "Great_Debate_(astronomy)" },
  { t: "Quantum Mechanics Formulated", d: "Heisenberg, Schrodinger, and Bohr developed quantum mechanics, transforming modern physics.", y: 1925, e: 1927, lane: "global", cat: "science", imp: 5, wiki: "Quantum_mechanics" },
  { t: "Schrodinger's Wave Equation", d: "Erwin Schrodinger's equation describes quantum particles as evolving waves of probability.", y: 1926, lane: "europe", cat: "science", lat: 47.4, lng: 8.5, imp: 5, wiki: "Schrödinger_equation" },
  { t: "Heisenberg's Uncertainty Principle", d: "Position and momentum cannot both be known exactly, a hard limit built into quantum mechanics.", y: 1927, lane: "europe", cat: "science", lat: 52.5, lng: 13.4, imp: 5, wiki: "Uncertainty_principle" },
  { t: "Hubble Discovers the Expanding Universe", d: "Edwin Hubble finds galaxies receding faster with distance, evidence the cosmos is expanding.", y: 1929, lane: "americas", cat: "science", lat: 34.2, lng: -118.1, imp: 5, wiki: "Hubble's_law" },
  { t: "Gandhi's Salt March", d: "Gandhi led a 240-mile march to the sea to make salt in defiance of British colonial tax laws.", y: 1930, lane: "southasia", cat: "politics", lat: 21.7, lng: 72.62, imp: 4, wiki: "Salt_March" },
  { t: "Japanese Invasion of Manchuria", d: "Japan seized northeast China and set up the puppet state of Manchukuo.", y: 1931, e: 1932, lane: "eastasia", cat: "war", lat: 43.8, lng: 125.3, imp: 4, wiki: "Japanese_invasion_of_Manchuria" },
  { t: "Godel's Incompleteness Theorems", d: "Kurt Godel proves any consistent formal arithmetic contains true statements it cannot prove.", y: 1931, lane: "europe", cat: "science", lat: 48.2, lng: 16.4, imp: 4, wiki: "Gödel's_incompleteness_theorems" },
  { t: "Hitler's Rise to Power", d: "Hitler was appointed German chancellor, beginning the Nazi consolidation of dictatorial power.", y: 1933, lane: "europe", cat: "politics", lat: 52.52, lng: 13.4, imp: 5, wiki: "Adolf_Hitler's_rise_to_power" },
  { t: "The Turing Machine", d: "Alan Turing defines a universal model of computation, the theoretical basis of every computer.", y: 1936, lane: "europe", cat: "science", lat: 52.2, lng: 0.12, imp: 5, wiki: "Turing_machine" },
  { t: "Second Sino-Japanese War", d: "Full-scale war between China and Imperial Japan became part of World War II in Asia.", y: 1937, e: 1945, lane: "eastasia", cat: "war", lat: 32.06, lng: 118.8, imp: 4, wiki: "Second_Sino-Japanese_War" },
  { t: "Nanjing Massacre", d: "Japanese forces massacred and raped vast numbers of civilians after capturing the Chinese capital.", y: 1937, e: 1938, lane: "eastasia", cat: "war", lat: 32.06, lng: 118.8, imp: 4, wiki: "Nanjing_Massacre" },
  { t: "Munich Agreement", d: "Britain and France let Nazi Germany annex Czechoslovakia's Sudetenland in a bid to avoid war.", y: 1938, lane: "europe", cat: "politics", lat: 48.14, lng: 11.58, imp: 4, wiki: "Munich_Agreement" },
  { t: "Discovery of Nuclear Fission", d: "Hahn, Strassmann, Meitner, and Frisch show that splitting uranium releases enormous energy.", y: 1938, lane: "europe", cat: "science", lat: 52.5, lng: 13.3, imp: 5, wiki: "Discovery_of_nuclear_fission" },
  { t: "Lahore Resolution", d: "The Muslim League formally called for separate Muslim states, laying the basis for Pakistan.", y: 1940, lane: "southasia", cat: "politics", lat: 31.55, lng: 74.34, imp: 3, wiki: "Lahore_Resolution" },
  { t: "Chicago Pile-1, First Nuclear Reactor", d: "Enrico Fermi's team achieves the first controlled self-sustaining nuclear chain reaction.", y: 1942, lane: "americas", cat: "science", lat: 41.79, lng: -87.6, imp: 4, wiki: "Chicago_Pile-1" },
  { t: "Bengal Famine of 1943", d: "Wartime famine in British-ruled Bengal killed an estimated two to three million people.", y: 1943, lane: "southasia", cat: "economy", lat: 23.8, lng: 90.4, imp: 3, wiki: "Bengal_famine_of_1943" },
  { t: "Indonesian National Revolution", d: "Indonesia won independence from the Netherlands after a four-year armed and diplomatic struggle.", y: 1945, e: 1949, lane: "seasia", cat: "war", lat: -6.2, lng: 106.8, imp: 3, wiki: "Indonesian_National_Revolution" },
  { t: "ENIAC, First Electronic Computer", d: "The room-sized ENIAC becomes the first general-purpose electronic digital computer.", y: 1945, lane: "americas", cat: "science", lat: 39.95, lng: -75.19, imp: 5, wiki: "ENIAC" },
  { t: "Assassination of Gandhi", d: "Hindu nationalist Nathuram Godse shot and killed Mohandas Gandhi in New Delhi.", y: 1948, lane: "southasia", cat: "politics", lat: 28.61, lng: 77.21, imp: 3, wiki: "Assassination_of_Mahatma_Gandhi" },
  { t: "Shannon Founds Information Theory", d: "Claude Shannon defines the bit and the limits of communication, birthing the digital age.", y: 1948, lane: "americas", cat: "science", lat: 40.7, lng: -74.4, imp: 4, wiki: "A_Mathematical_Theory_of_Communication" },
  { t: "Founding of NATO", d: "Twelve Western nations formed a collective-defense alliance at the start of the Cold War.", y: 1949, lane: "global", cat: "politics", lat: 50.85, lng: 4.35, imp: 4, wiki: "NATO" },
  { t: "Korean War", d: "A North Korean invasion drew in UN and Chinese forces, ending in stalemate near the 38th parallel.", y: 1950, e: 1953, lane: "eastasia", cat: "war", lat: 37.57, lng: 126.98, imp: 4, wiki: "Korean_War" },
  { t: "Mau Mau Uprising", d: "Kikuyu-led fighters waged an armed revolt against British colonial rule in Kenya.", y: 1952, e: 1960, lane: "africa", cat: "war", lat: -0.02, lng: 37.9, imp: 3, wiki: "Mau_Mau_rebellion" },
  { t: "1953 Iranian Coup", d: "US and British intelligence backed a coup that ousted Iran's elected PM Mohammad Mosaddegh.", y: 1953, lane: "westasia", cat: "politics", lat: 35.69, lng: 51.39, imp: 3, wiki: "1953_Iranian_coup_d'état" },
  { t: "Algerian War of Independence", d: "Algeria's FLN fought an eight-year war that ended 132 years of French colonial rule.", y: 1954, e: 1962, lane: "africa", cat: "war", lat: 36.75, lng: 3.06, imp: 4, wiki: "Algerian_War" },
  { t: "Battle of Dien Bien Phu", d: "Viet Minh forces defeated the French garrison, ending French colonial rule in Indochina.", y: 1954, lane: "seasia", cat: "war", lat: 21.39, lng: 103.02, imp: 4, wiki: "Battle_of_Dien_Bien_Phu" },
  { t: "Brown v. Board of Education", d: "The US Supreme Court ruled racial segregation in public schools unconstitutional.", y: 1954, lane: "americas", cat: "politics", lat: 38.9, lng: -77, imp: 4, wiki: "Brown_v._Board_of_Education" },
  { t: "Bandung Conference", d: "Asian and African states met in Indonesia to promote decolonization and non-alignment.", y: 1955, lane: "seasia", cat: "politics", lat: -6.9, lng: 107.6, imp: 3, wiki: "Bandung_Conference" },
  { t: "Polio Vaccine", d: "Jonas Salk's inactivated vaccine is proven effective, beginning the retreat of polio worldwide.", y: 1955, lane: "americas", cat: "science", lat: 40.44, lng: -79.96, imp: 5, wiki: "Polio_vaccine" },
  { t: "Hungarian Revolution of 1956", d: "A nationwide uprising against Soviet-backed rule in Hungary was crushed by invading Red Army tanks.", y: 1956, lane: "europe", cat: "war", lat: 47.5, lng: 19.04, imp: 4, wiki: "Hungarian_Revolution_of_1956" },
  { t: "Great Leap Forward", d: "Mao's forced collectivization drive triggered a famine that killed tens of millions in China.", y: 1958, e: 1962, lane: "eastasia", cat: "economy", lat: 39.9, lng: 116.4, imp: 4, wiki: "Great_Leap_Forward" },
  { t: "Sharpeville Massacre", d: "South African police killed 69 unarmed protesters demonstrating against apartheid pass laws.", y: 1960, lane: "africa", cat: "politics", lat: -26.69, lng: 27.87, imp: 4, wiki: "Sharpeville_massacre" },
  { t: "Congo Crisis", d: "Newly independent Congo descended into secession, foreign intervention, and Lumumba's assassination.", y: 1960, e: 1965, lane: "africa", cat: "politics", lat: -4.32, lng: 15.32, imp: 3, wiki: "Congo_Crisis" },
  { t: "Founding of OPEC", d: "Five oil-exporting states founded OPEC in Baghdad to coordinate petroleum policy and prices.", y: 1960, lane: "westasia", cat: "economy", lat: 33.32, lng: 44.36, imp: 4, wiki: "OPEC" },
  { t: "First Working Laser", d: "Theodore Maiman fires the first laser, a coherent light source now central to technology.", y: 1960, lane: "americas", cat: "science", lat: 34, lng: -118.7, imp: 4, wiki: "Laser" },
  { t: "Building of the Berlin Wall", d: "East Germany sealed off West Berlin with a fortified wall, a lasting symbol of Cold War division.", y: 1961, lane: "europe", cat: "politics", lat: 52.52, lng: 13.38, imp: 4, wiki: "Berlin_Wall" },
  { t: "First Human in Space", d: "Soviet cosmonaut Yuri Gagarin became the first person to orbit Earth aboard Vostok 1.", y: 1961, lane: "global", cat: "exploration", imp: 5, wiki: "Vostok_1" },
  { t: "Cuban Missile Crisis", d: "A 13-day standoff over Soviet missiles in Cuba brought the US and USSR to the brink of nuclear war.", y: 1962, lane: "americas", cat: "politics", lat: 23, lng: -82, imp: 5, wiki: "Cuban_Missile_Crisis" },
  { t: "Assassination of John F. Kennedy", d: "US President John F. Kennedy was shot dead while riding in a motorcade in Dallas, Texas.", y: 1963, lane: "americas", cat: "politics", lat: 32.78, lng: -96.8, imp: 4, wiki: "Assassination_of_John_F._Kennedy" },
  { t: "Quasars Identified", d: "3C 273 is recognized as a hugely distant, luminous galactic nucleus powered by a black hole.", y: 1963, lane: "cosmos", cat: "cosmic", imp: 3, wiki: "3C_273" },
  { t: "Nigerian Civil War (Biafra)", d: "Nigeria fought the secessionist Republic of Biafra in a war marked by mass famine.", y: 1967, e: 1970, lane: "africa", cat: "war", lat: 6.5, lng: 7.5, imp: 4, wiki: "Nigerian_Civil_War" },
  { t: "First Human Heart Transplant", d: "Christiaan Barnard performs the first human-to-human heart transplant in Cape Town.", y: 1967, lane: "africa", cat: "science", lat: -33.94, lng: 18.46, imp: 4, wiki: "Heart_transplantation" },
  { t: "Discovery of Pulsars", d: "Jocelyn Bell Burnell detects regular radio pulses from a rapidly spinning neutron star.", y: 1967, lane: "cosmos", cat: "cosmic", imp: 4, wiki: "PSR_B1919+21" },
  { t: "Prague Spring", d: "Czechoslovak reforms toward 'socialism with a human face' were ended by a Warsaw Pact invasion.", y: 1968, lane: "europe", cat: "politics", lat: 50.09, lng: 14.42, imp: 3, wiki: "Prague_Spring" },
  { t: "Tet Offensive", d: "Coordinated North Vietnamese and Viet Cong attacks shifted US opinion against the Vietnam War.", y: 1968, lane: "seasia", cat: "war", lat: 16.47, lng: 107.58, imp: 4, wiki: "Tet_Offensive" },
  { t: "Assassination of Martin Luther King Jr.", d: "The civil rights leader was assassinated in Memphis, sparking nationwide unrest.", y: 1968, lane: "americas", cat: "politics", lat: 35.13, lng: -90.05, imp: 4, wiki: "Assassination_of_Martin_Luther_King_Jr." },
  { t: "1970 Bhola Cyclone", d: "A catastrophic tropical cyclone struck East Pakistan, killing up to 500,000 and fueling Bengali unrest.", y: 1970, lane: "southasia", cat: "science", lat: 22.7, lng: 91.1, imp: 3, wiki: "1970_Bhola_cyclone" },
  { t: "Evidence for Dark Matter", d: "Galaxy rotation curves reveal far more mass than visible matter can account for.", y: 1970, lane: "cosmos", cat: "cosmic", imp: 4, wiki: "Dark_matter" },
  { t: "Bangladesh Liberation War", d: "East Pakistan won independence as Bangladesh after a nine-month war and Indian intervention.", y: 1971, lane: "southasia", cat: "war", lat: 23.8, lng: 90.4, imp: 4, wiki: "Bangladesh_Liberation_War" },
  { t: "The First Microprocessor", d: "Intel's 4004 puts a whole CPU on a single chip, launching the microprocessor revolution.", y: 1971, lane: "americas", cat: "science", lat: 37.4, lng: -121.9, imp: 5, wiki: "Intel_4004" },
  { t: "First Black Hole Identified", d: "Cygnus X-1 becomes the first widely accepted stellar-mass black hole candidate.", y: 1971, lane: "cosmos", cat: "cosmic", imp: 3, wiki: "Cygnus_X-1" },
  { t: "Nixon's Visit to China", d: "U.S. President Nixon's visit to Mao's China reopened relations and reshaped Cold War diplomacy.", y: 1972, lane: "eastasia", cat: "politics", lat: 39.9, lng: 116.4, imp: 4, wiki: "1972_visit_by_Richard_Nixon_to_China" },
  { t: "Watergate Scandal", d: "A break-in and cover-up exposed abuses of power and forced U.S. President Nixon to resign in 1974.", y: 1972, e: 1974, lane: "americas", cat: "politics", lat: 38.9, lng: -77.05, imp: 4, wiki: "Watergate_scandal" },
  { t: "Roe v. Wade", d: "The U.S. Supreme Court recognized a constitutional right to abortion, a ruling overturned in 2022.", y: 1973, lane: "americas", cat: "politics", lat: 38.89, lng: -77, imp: 4, wiki: "Roe_v._Wade" },
  { t: "1973 Oil Crisis", d: "An OPEC embargo quadrupled oil prices, triggering global recession and energy shocks.", y: 1973, lane: "global", cat: "economy", imp: 4, wiki: "1973_oil_crisis" },
  { t: "Yom Kippur War", d: "Egypt and Syria launched a surprise attack on Israel, reshaping Middle East diplomacy.", y: 1973, lane: "westasia", cat: "war", lat: 30.6, lng: 32.3, imp: 4, wiki: "Yom_Kippur_War" },
  { t: "Carnation Revolution", d: "A near-bloodless military coup ended Portugal's dictatorship and its African colonial wars.", y: 1974, lane: "europe", cat: "politics", lat: 38.72, lng: -9.14, imp: 3, wiki: "Carnation_Revolution" },
  { t: "Cambodian Genocide", d: "The Khmer Rouge under Pol Pot killed some 1.5-2 million Cambodians in forced labor and purges.", y: 1975, e: 1979, lane: "seasia", cat: "politics", lat: 11.55, lng: 104.9, imp: 4, wiki: "Cambodian_genocide" },
  { t: "Camp David Accords", d: "U.S.-brokered talks led Egypt and Israel toward peace and mutual recognition.", y: 1978, lane: "westasia", cat: "politics", lat: 39.65, lng: -77.47, imp: 4, wiki: "Camp_David_Accords" },
  { t: "First IVF Birth", d: "Louise Brown, conceived by in vitro fertilization, is born, opening modern reproductive medicine.", y: 1978, lane: "europe", cat: "science", lat: 53.5, lng: -2.1, imp: 4, wiki: "Louise_Brown" },
  { t: "Iran Hostage Crisis", d: "Iranian students seized the U.S. embassy in Tehran, holding 52 Americans for 444 days.", y: 1979, e: 1981, lane: "westasia", cat: "politics", lat: 35.7, lng: 51.42, imp: 3, wiki: "Iran_hostage_crisis" },
  { t: "Soviet-Afghan War", d: "The USSR invaded Afghanistan, fighting a decade-long insurgency backed by the U.S. and allies.", y: 1979, e: 1989, lane: "westasia", cat: "war", lat: 34.53, lng: 69.17, imp: 4, wiki: "Soviet–Afghan_War" },
  { t: "Solidarity Movement in Poland", d: "An independent trade union led by Lech Walesa challenged communist rule and inspired reform.", y: 1980, lane: "europe", cat: "politics", lat: 54.35, lng: 18.65, imp: 4, wiki: "Solidarity_(Polish_trade_union)" },
  { t: "Iran-Iraq War", d: "A grinding eight-year war between Iran and Iraq killed hundreds of thousands with little territorial change.", y: 1980, e: 1988, lane: "westasia", cat: "war", lat: 33.3, lng: 47.6, imp: 4, wiki: "Iran–Iraq_War" },
  { t: "Eradication of Smallpox", d: "The WHO declares smallpox eradicated, the first human disease wiped out by vaccination.", y: 1980, lane: "global", cat: "science", imp: 4, wiki: "Eradication_of_smallpox" },
  { t: "HIV/AIDS Epidemic Recognized", d: "Physicians identified AIDS, beginning a global epidemic that has killed tens of millions.", y: 1981, lane: "global", cat: "science", imp: 5, wiki: "HIV/AIDS" },
  { t: "Sri Lankan Civil War", d: "A 26-year conflict between the government and Tamil Tigers over an independent Tamil homeland.", y: 1983, e: 2009, lane: "southasia", cat: "war", lat: 8.6, lng: 80.4, imp: 3, wiki: "Sri_Lankan_Civil_War" },
  { t: "HIV Identified", d: "Researchers isolate the virus that causes AIDS, enabling testing and eventual treatments.", y: 1983, lane: "europe", cat: "science", lat: 48.84, lng: 2.31, imp: 4, wiki: "HIV" },
  { t: "Assassination of Indira Gandhi", d: "India's prime minister was killed by her bodyguards, sparking deadly anti-Sikh riots.", y: 1984, lane: "southasia", cat: "politics", lat: 28.6, lng: 77.2, imp: 3, wiki: "Assassination_of_Indira_Gandhi" },
  { t: "Bhopal Disaster", d: "A toxic gas leak at a Union Carbide plant in India killed thousands in history's worst industrial accident.", y: 1984, lane: "southasia", cat: "science", lat: 23.28, lng: 77.41, imp: 4, wiki: "Bhopal_disaster" },
  { t: "Live Aid", d: "A global charity concert broadcast to over a billion people raised funds for Ethiopian famine relief.", y: 1985, lane: "global", cat: "culture", imp: 3, wiki: "Live_Aid" },
  { t: "Buckminsterfullerene Discovered", d: "Chemists find C60, a soccer-ball carbon molecule, opening the field of nanocarbon materials.", y: 1985, lane: "americas", cat: "science", lat: 29.7, lng: -95.4, imp: 3, wiki: "Buckminsterfullerene" },
  { t: "Chernobyl Disaster", d: "A reactor explosion in Soviet Ukraine caused history's worst nuclear accident and vast radioactive fallout.", y: 1986, lane: "europe", cat: "science", lat: 51.39, lng: 30.1, imp: 5, wiki: "Chernobyl_disaster" },
  { t: "Challenger Disaster", d: "The Space Shuttle Challenger broke apart shortly after launch, killing all seven crew members.", y: 1986, lane: "americas", cat: "exploration", lat: 28.5, lng: -80.65, imp: 3, wiki: "Space_Shuttle_Challenger_disaster" },
  { t: "Montreal Protocol", d: "Nations agreed to phase out ozone-depleting chemicals in a landmark environmental treaty.", y: 1987, lane: "global", cat: "science", imp: 4, wiki: "Montreal_Protocol" },
  { t: "German Reunification", d: "East and West Germany reunited a year after the Berlin Wall fell, ending Cold War division.", y: 1990, lane: "europe", cat: "politics", lat: 52.52, lng: 13.4, imp: 4, wiki: "German_reunification" },
  { t: "Gulf War", d: "A U.S.-led coalition expelled Iraqi forces from Kuwait after Saddam Hussein's 1990 invasion.", y: 1990, e: 1991, lane: "westasia", cat: "war", lat: 29.37, lng: 47.98, imp: 4, wiki: "Gulf_War" },
  { t: "Hubble Space Telescope Launched", d: "An orbiting observatory above the atmosphere delivers unprecedented deep views of the cosmos.", y: 1990, lane: "americas", cat: "science", lat: 28.6, lng: -80.6, imp: 4, wiki: "Hubble_Space_Telescope" },
  { t: "Bosnian War", d: "The breakup of Yugoslavia brought ethnic war, siege, and genocide to Bosnia and Herzegovina.", y: 1992, e: 1995, lane: "europe", cat: "war", lat: 43.85, lng: 18.36, imp: 4, wiki: "Bosnian_War" },
  { t: "Oslo Accords", d: "Israel and the PLO signed mutual recognition and a framework for Palestinian self-government.", y: 1993, lane: "westasia", cat: "politics", lat: 31.78, lng: 35.22, imp: 4, wiki: "Oslo_Accords" },
  { t: "NAFTA Takes Effect", d: "The North American Free Trade Agreement created a vast free-trade zone across the U.S., Canada, and Mexico.", y: 1994, lane: "americas", cat: "economy", imp: 3, wiki: "North_American_Free_Trade_Agreement" },
  { t: "Dolly the Sheep Cloned", d: "Scientists in Scotland cloned the first mammal from an adult cell, a milestone in genetics.", y: 1996, lane: "europe", cat: "science", lat: 55.95, lng: -3.19, imp: 4, wiki: "Dolly_(sheep)" },
  { t: "Deep Blue Beats Kasparov", d: "IBM's chess computer defeated world champion Garry Kasparov, a landmark in artificial intelligence.", y: 1997, lane: "americas", cat: "science", lat: 40.71, lng: -74, imp: 3, wiki: "Deep_Blue_versus_Garry_Kasparov" },
  { t: "Handover of Hong Kong", d: "Britain returned Hong Kong to China under a 'one country, two systems' arrangement.", y: 1997, lane: "eastasia", cat: "politics", lat: 22.28, lng: 114.16, imp: 4, wiki: "Handover_of_Hong_Kong" },
  { t: "Asian Financial Crisis", d: "Currency and debt collapses swept East and Southeast Asia, forcing IMF bailouts.", y: 1997, lane: "seasia", cat: "economy", lat: 13.75, lng: 100.5, imp: 4, wiki: "1997_Asian_financial_crisis" },
  { t: "Good Friday Agreement", d: "A peace accord largely ended three decades of sectarian conflict in Northern Ireland.", y: 1998, lane: "europe", cat: "politics", lat: 54.6, lng: -5.93, imp: 3, wiki: "Good_Friday_Agreement" },
  { t: "Second Congo War", d: "A continental war drawing in nine African nations killed millions, mostly from disease and famine.", y: 1998, e: 2003, lane: "africa", cat: "war", lat: -4.32, lng: 15.31, imp: 4, wiki: "Second_Congo_War" },
  { t: "Iraq War", d: "A U.S.-led invasion toppled Saddam Hussein, igniting years of insurgency and sectarian conflict.", y: 2003, e: 2011, lane: "westasia", cat: "war", lat: 33.31, lng: 44.36, imp: 5, wiki: "Iraq_War" },
  { t: "War in Darfur", d: "Conflict in western Sudan brought mass killing and displacement widely labeled genocide.", y: 2003, lane: "africa", cat: "war", lat: 13.5, lng: 24.9, imp: 4, wiki: "War_in_Darfur" },
  { t: "Indian Ocean Tsunami", d: "A magnitude 9.1 undersea quake off Sumatra unleashed a tsunami that killed about 230,000 people.", y: 2004, lane: "seasia", cat: "science", lat: 3.32, lng: 95.85, imp: 5, wiki: "2004_Indian_Ocean_earthquake_and_tsunami" },
  { t: "Hurricane Katrina", d: "A powerful hurricane flooded New Orleans, killing over 1,800 and exposing failures of disaster response.", y: 2005, lane: "americas", cat: "science", lat: 29.95, lng: -90.07, imp: 3, wiki: "Hurricane_Katrina" },
  { t: "Large Hadron Collider Starts Up", d: "The world's largest particle accelerator began operating near Geneva to probe fundamental physics.", y: 2008, lane: "europe", cat: "science", lat: 46.23, lng: 6.05, imp: 4, wiki: "Large_Hadron_Collider" },
  { t: "Kepler Hunts Exoplanets", d: "NASA's Kepler telescope launches, finding thousands of planets by watching stars dim during transits.", y: 2009, lane: "cosmos", cat: "cosmic", imp: 4, wiki: "Kepler_space_telescope" },
  { t: "Fukushima Nuclear Accident", d: "A tsunami triggered meltdowns at Japan's Fukushima plant, the worst nuclear disaster since Chernobyl.", y: 2011, lane: "eastasia", cat: "science", lat: 37.42, lng: 141.03, imp: 4, wiki: "Fukushima_nuclear_accident" },
  { t: "Syrian Civil War", d: "An uprising against Assad spiraled into a multi-sided war displacing millions and drawing in world powers.", y: 2011, lane: "westasia", cat: "war", lat: 34.8, lng: 38.9, imp: 5, wiki: "Syrian_civil_war" },
  { t: "Libyan Civil War", d: "An armed uprising, aided by NATO airstrikes, overthrew and killed longtime ruler Muammar Gaddafi.", y: 2011, lane: "africa", cat: "war", lat: 32.89, lng: 13.18, imp: 3, wiki: "First_Libyan_Civil_War" },
  { t: "CRISPR Gene Editing", d: "Scientists adapted CRISPR-Cas9 into a precise, cheap tool to edit DNA, transforming biology and medicine.", y: 2012, lane: "global", cat: "science", imp: 5, wiki: "CRISPR_gene_editing" },
  { t: "Higgs Boson Discovered", d: "CERN's Large Hadron Collider detects the Higgs boson, confirming how particles gain mass.", y: 2012, lane: "europe", cat: "science", lat: 46.23, lng: 6.05, imp: 4, wiki: "Higgs_boson" },
  { t: "AlexNet Sparks the Deep Learning Era", d: "A deep neural network crushes an image-recognition contest, igniting the modern AI boom.", y: 2012, lane: "americas", cat: "science", lat: 43.66, lng: -79.4, imp: 4, wiki: "AlexNet" },
  { t: "Voyager 1 Enters Interstellar Space", d: "The Voyager 1 probe crosses beyond the Sun's heliosphere, the first craft to reach interstellar space.", y: 2012, lane: "cosmos", cat: "cosmic", imp: 4, wiki: "Voyager_1" },
  { t: "Russian Annexation of Crimea", d: "Russia seized and annexed Crimea from Ukraine, triggering sanctions and a lasting confrontation.", y: 2014, lane: "europe", cat: "politics", lat: 44.95, lng: 34.1, imp: 4, wiki: "Annexation_of_Crimea_by_the_Russian_Federation" },
  { t: "Paris Agreement", d: "Nearly every nation pledged to curb greenhouse emissions to limit global warming under this climate accord.", y: 2015, lane: "global", cat: "politics", lat: 48.86, lng: 2.35, imp: 4, wiki: "Paris_Agreement" },
  { t: "Reusable Rockets: Falcon 9 Landing", d: "SpaceX lands an orbital-class booster upright, proving rockets can be flown again and again.", y: 2015, lane: "americas", cat: "science", lat: 28.5, lng: -80.5, imp: 4, wiki: "Falcon_9" },
  { t: "AlphaGo Beats Lee Sedol", d: "Google's AI defeated a top Go champion, a milestone once thought decades away for machines.", y: 2016, lane: "eastasia", cat: "science", lat: 37.57, lng: 126.98, imp: 4, wiki: "AlphaGo_versus_Lee_Sedol" },
  { t: "Brexit Referendum", d: "British voters chose to leave the European Union, upending UK politics and EU integration.", y: 2016, lane: "europe", cat: "politics", lat: 51.51, lng: -0.13, imp: 4, wiki: "2016_United_Kingdom_European_Union_membership_referendum" },
  { t: "First Crewed Commercial Spaceflight", d: "SpaceX's Crew Dragon carried NASA astronauts to orbit, the first crewed launch by a private company.", y: 2020, lane: "americas", cat: "exploration", lat: 28.61, lng: -80.6, imp: 4, wiki: "Crew_Dragon_Demo-2" },
  { t: "Russian Invasion of Ukraine", d: "Russia launched a full-scale invasion of Ukraine, sparking Europe's largest war since 1945.", y: 2022, lane: "europe", cat: "war", lat: 50.45, lng: 30.52, imp: 5, wiki: "Russian_invasion_of_Ukraine" },
  { t: "Israel-Hamas War", d: "A Hamas attack on Israel triggered a devastating war in Gaza with vast civilian casualties.", y: 2023, lane: "westasia", cat: "war", lat: 31.5, lng: 34.47, imp: 5, wiki: "Israel–Hamas_war" },
];

// Directed links, referenced by event title so they survive re-seeding.
// [from, to, label, kind?]
// prettier-ignore
const CONNECTIONS: [string, string, string, string?][] = [
  // deep-time descent
  ["First Life", "Cambrian Explosion", "life diversifies into complex forms", "evolution"],
  ["Dinosaur Extinction", "First Primates", "mammals radiate into the empty world", "evolution"],
  ["Hominins Diverge", "Homo sapiens Appears", "the human line evolves", "evolution"],
  // human migration
  ["Homo sapiens Appears", "Out of Africa", "modern humans begin to spread", "migration"],
  ["Out of Africa", "First Australians", "a southern coastal route", "migration"],
  ["Out of Africa", "Peopling of the Americas", "the long walk into a new hemisphere", "migration"],
  // ideas & technology crossing regions
  ["Agricultural Revolution", "First Cities: Uruk", "farming surplus enables cities", "cause"],
  ["Buddha", "Maurya Empire & Ashoka", "Ashoka spreads Buddhism across Asia", "influence"],
  ["Invention of Paper", "Islamic Golden Age", "papermaking travels the Silk Road to Baghdad", "influence"],
  ["Silk Road Opens", "Islamic Golden Age", "goods and knowledge flow west", "influence"],
  ["Rise of Islam", "Islamic Golden Age", "a new empire funds learning", "cause"],
  ["Rise of Islam", "The Crusades Begin", "a contested Holy Land", "cause"],
  ["Gunpowder Invented", "Fall of Constantinople", "Chinese gunpowder becomes Ottoman cannon", "influence"],
  ["Mongol Empire", "The Black Death", "plague rides the Mongol trade routes", "cause"],
  // the pivot of 1492
  ["Fall of Constantinople", "Columbus Reaches America", "blocked land routes push Europe to sea", "cause"],
  ["Columbus Reaches America", "The Columbian Exchange", "two hemispheres collide", "cause"],
  ["Columbus Reaches America", "Fall of the Aztec Empire", "conquest follows contact", "cause"],
  ["The Columbian Exchange", "Transatlantic Slave Trade", "plantation economies demand labor", "cause"],
  // printing & reform
  ["Invention of Paper", "Gutenberg's Printing Press", "paper reaches Europe", "influence"],
  ["Gutenberg's Printing Press", "Protestant Reformation", "cheap print spreads Luther's ideas", "cause"],
  // science to industry to modernity
  ["Newton's Principia", "Industrial Revolution", "physics underwrites the machine age", "influence"],
  ["Industrial Revolution", "World War I", "industrial power, industrial war", "cause"],
  // age of revolutions
  ["U.S. Declaration of Independence", "French Revolution", "revolutionary ideals cross the Atlantic", "influence"],
  ["French Revolution", "Latin American Independence", "liberty inspires the colonies", "influence"],
  // the information age chain
  ["Structure of DNA", "Human Genome Sequenced", "from the double helix to the whole book", "influence"],
  ["Space Age Begins", "Moon Landing", "the race reaches the Moon", "cause"],
  ["The Internet (ARPANET)", "World Wide Web", "a network gains a face", "cause"],
  ["World Wide Web", "The Smartphone Era", "the web goes everywhere", "cause"],
  ["The Smartphone Era", "Generative AI", "ubiquitous data trains the models", "cause"],

  // ── expanded threads across the enriched dataset ──
  // classical Mediterranean
  ["Cyrus the Great Founds Achaemenid Empire", "Battle of Marathon", "Persian expansion meets Greek defiance", "cause"],
  ["Battle of Marathon", "Battle of Thermopylae", "Persia returns in force", "cause"],
  ["Battle of Thermopylae", "Battle of Salamis", "the war turns at sea", "cause"],
  ["Peloponnesian War", "Trial and Death of Socrates", "a defeated Athens turns on its gadfly", "influence"],
  ["Plato Founds the Academy", "Aristotle Founds the Lyceum", "the student founds his own school", "influence"],
  ["Aristotle Founds the Lyceum", "Alexander the Great", "the philosopher tutors the conqueror", "influence"],
  ["Second Punic War and Hannibal", "Destruction of Carthage", "Rome ends its great rival", "cause"],
  ["Caesar's Conquest of Gaul", "Assassination of Julius Caesar", "a general too powerful for the Senate", "cause"],
  ["Assassination of Julius Caesar", "Augustus Becomes First Emperor", "civil war ends the Republic", "cause"],
  ["Augustus Becomes First Emperor", "Pax Romana Begins", "one ruler brings two centuries of peace", "cause"],
  // faith and empire
  ["Edict of Milan Legalizes Christianity", "First Council of Nicaea", "a legal church defines its creed", "cause"],
  ["Rise of Islam", "Battle of Yarmuk", "the young caliphate defeats Byzantium", "cause"],
  ["Battle of Yarmuk", "Umayyad Caliphate", "conquest founds an empire", "cause"],
  ["Umayyad Caliphate", "Abbasid Caliphate", "one dynasty topples another", "cause"],
  ["Abbasid Caliphate", "Founding of Baghdad", "a new capital for a new dynasty", "cause"],
  ["Founding of Baghdad", "House of Wisdom", "the caliphs fund a house of learning", "cause"],
  ["House of Wisdom", "Al-Khwarizmi and Algebra", "Baghdad's scholars found algebra", "cause"],
  ["Al-Khwarizmi and Algebra", "Fibonacci Introduces Arabic Numerals", "Arabic mathematics reaches Europe", "influence"],
  // the Mongol century
  ["Genghis Khan Unites Mongols", "Mongol Empire", "unification launches world conquest", "cause"],
  ["Mongol Empire", "Mongol Sack of Baghdad", "the Mongols end the Abbasid caliphate", "cause"],
  ["Mongol Sack of Baghdad", "Battle of Ain Jalut", "the Mongols are finally halted", "cause"],
  ["Kublai Khan Founds Yuan", "Mongol Invasions of Japan", "Yuan fleets sail against Japan", "cause"],
  // print, science, revolution
  ["Gutenberg's Printing Press", "Copernicus Proposes Heliocentrism", "cheap print spreads radical ideas", "influence"],
  ["Copernicus Proposes Heliocentrism", "Galileo's Telescope", "a new cosmos to observe", "influence"],
  ["Galileo's Telescope", "Newton's Principia", "observation meets mathematics", "influence"],
  ["The Enlightenment", "U.S. Declaration of Independence", "Enlightenment ideals in a founding document", "influence"],
  ["The Enlightenment", "French Revolution", "reason turns revolutionary", "influence"],
  // the age of revolutions
  ["Battles of Lexington and Concord", "U.S. Declaration of Independence", "war precedes the declaration", "cause"],
  ["Haitian Revolution", "Latin American Independence", "a slave revolt inspires a continent", "influence"],
  ["Bolívar's Independence Campaigns", "Latin American Independence", "Bolívar liberates the north", "cause"],
  ["French Revolution", "Battle of Waterloo", "revolution to empire to defeat", "cause"],
  ["Battle of Waterloo", "Congress of Vienna", "the victors redraw Europe", "cause"],
  ["Congress of Vienna", "Revolutions of 1848", "a suppressed order cracks open", "influence"],
  ["Revolutions of 1848", "Unification of Italy", "national movements advance", "influence"],
  ["Revolutions of 1848", "Unification of Germany", "national movements advance", "influence"],
  // industry, science, and the modern world
  ["Faraday's Electromagnetic Induction", "Bell's Telephone", "electromagnetism enables the telephone", "influence"],
  ["Faraday's Electromagnetic Induction", "Marconi's Wireless Telegraphy", "fields become wireless waves", "influence"],
  ["Pasteur's Germ Theory", "Fleming Discovers Penicillin", "germs understood, then defeated", "influence"],
  ["Einstein's Theory of Relativity", "Atomic Bombings of Japan", "mass-energy becomes a weapon", "influence"],
  ["Atomic Bombings of Japan", "Nuclear Age", "the bomb opens a new era", "cause"],
  ["Invention of the Transistor", "The Integrated Circuit", "transistors shrink onto a chip", "cause"],
  ["The Integrated Circuit", "The Personal Computer", "chips make the computer personal", "cause"],
  ["The Personal Computer", "World Wide Web", "personal machines meet the network", "influence"],
  // trade, money, and empire
  ["Fall of Granada Ends the Reconquista", "Columbus Reaches America", "1492: a unified Spain turns outward", "cause"],
  ["Hernán Cortés Lands in Mexico", "Fall of the Aztec Empire", "contact turns to conquest", "cause"],
  ["Pizarro Conquers the Inca", "Silver Discovered at Potosí", "conquest opens the silver mountain", "cause"],
  ["Battle of Plassey", "Indian Rebellion of 1857", "company rule breeds revolt", "cause"],
  ["Indian Rebellion of 1857", "British Raj", "the Crown takes direct control", "cause"],
  ["Wall Street Crash of 1929", "Great Depression", "the crash triggers the slump", "cause"],
  ["Bretton Woods System", "Launch of the Euro", "a postwar monetary order to a shared currency", "influence"],
  ["The 2008 Financial Crisis", "Creation of Bitcoin", "distrust of banks spurs a new money", "influence"],
  ["World War I", "Russian Revolution", "total war topples the Tsar", "cause"],
  ["Russian Revolution", "Dissolution of the Soviet Union", "the USSR's rise and eventual fall", "cause"],
];

// Polities: [name, lane, startYear, endYear|null, successorName|null].
// prettier-ignore
const POLITIES: [string, string, number, number | null, string | null][] = [
  // Europe
  ["Minoan Crete", "europe", -2700, -1100, null],
  ["Ancient Greece", "europe", -800, -146, null],
  ["Kingdom of Macedon", "europe", -808, -168, null],
  ["Roman Republic", "europe", -509, -27, "Roman Empire"],
  ["Roman Empire", "europe", -27, 476, "Byzantine Empire"],
  ["Kingdom of England", "europe", 927, 1707, "Kingdom of Great Britain"],
  ["Holy Roman Empire", "europe", 800, 1806, null],
  ["Kingdom of France", "europe", 843, 1792, "French Republic"],
  ["French Republic", "europe", 1792, null, null],
  ["Kingdom of Spain", "europe", 1479, null, null],
  ["Kingdom of Great Britain", "europe", 1707, 1801, "United Kingdom"],
  ["United Kingdom", "europe", 1801, null, null],
  ["East Germany", "europe", 1949, 1990, null],
  // West Asia
  ["Sumer", "westasia", -4500, -1900, "Babylonia"],
  ["Babylonia", "westasia", -1894, -539, null],
  ["Assyrian Empire", "westasia", -2025, -609, null],
  ["Achaemenid Persia", "westasia", -550, -330, null],
  ["Byzantine Empire", "westasia", 330, 1453, "Ottoman Empire"],
  ["Abbasid Caliphate", "westasia", 750, 1258, null],
  ["Ottoman Empire", "westasia", 1299, 1922, "Republic of Turkey"],
  ["Republic of Turkey", "westasia", 1923, null, null],
  ["State of Israel", "westasia", 1948, null, null],
  // Africa — note Ancient Egypt → modern Egypt: two polities, same place
  ["Ancient Egypt", "africa", -3100, -30, "Arab Republic of Egypt"],
  ["Kingdom of Kush", "africa", -1070, 350, null],
  ["Carthage", "africa", -814, -146, null],
  ["Kingdom of Aksum", "africa", 100, 960, null],
  ["Ghana Empire", "africa", 300, 1240, "Mali Empire"],
  ["Great Zimbabwe", "africa", 1100, 1450, null],
  ["Mali Empire", "africa", 1235, 1670, "Songhai Empire"],
  ["Songhai Empire", "africa", 1464, 1591, null],
  ["Arab Republic of Egypt", "africa", 1953, null, null],
  // South Asia
  ["Indus Valley Civilization", "southasia", -3300, -1300, null],
  ["Maurya Empire", "southasia", -322, -184, null],
  ["Gupta Empire", "southasia", 320, 550, null],
  ["Chola Dynasty", "southasia", 848, 1279, null],
  ["Delhi Sultanate", "southasia", 1206, 1526, "Mughal Empire"],
  ["Mughal Empire", "southasia", 1526, 1857, "British Raj"],
  ["British Raj", "southasia", 1858, 1947, "Republic of India"],
  ["Republic of India", "southasia", 1947, null, null],
  // East Asia
  ["Shang Dynasty", "eastasia", -1600, -1046, null],
  ["Qin Dynasty", "eastasia", -221, -206, "Han Dynasty"],
  ["Han Dynasty", "eastasia", -206, 220, null],
  ["Tang Dynasty", "eastasia", 618, 907, null],
  ["Song Dynasty", "eastasia", 960, 1279, null],
  ["Mongol Empire", "eastasia", 1206, 1368, "Ming Dynasty"],
  ["Joseon", "eastasia", 1392, 1897, null],
  ["Ming Dynasty", "eastasia", 1368, 1644, "Qing Dynasty"],
  ["Qing Dynasty", "eastasia", 1644, 1912, "People's Republic of China"],
  ["Empire of Japan", "eastasia", 1868, 1947, null],
  ["People's Republic of China", "eastasia", 1949, null, null],
  // SE Asia & Oceania
  ["Srivijaya", "seasia", 650, 1377, null],
  ["Khmer Empire", "seasia", 802, 1431, null],
  ["Majapahit", "seasia", 1293, 1527, null],
  // Americas
  ["Norte Chico", "americas", -3500, -1800, null],
  ["Olmec", "americas", -1500, -400, null],
  ["Maya Civilization", "americas", -750, 1500, null],
  ["Cahokia", "americas", 1050, 1350, null],
  ["Aztec Empire", "americas", 1325, 1521, null],
  ["Inca Empire", "americas", 1438, 1533, null],
  ["United States", "americas", 1776, null, null],
];

// event title → polity name (must share the event's lane)
const POLITY_OF_EVENT: Record<string, string> = {
  "Egypt Unified": "Ancient Egypt",
  "Great Pyramid of Giza": "Ancient Egypt",
  "Kingdom of Kush": "Kingdom of Kush",
  "Carthage Founded": "Carthage",
  "Kingdom of Aksum": "Kingdom of Aksum",
  "Ghana Empire": "Ghana Empire",
  "Great Zimbabwe": "Great Zimbabwe",
  "Mali Empire & Mansa Musa": "Mali Empire",
  "Timbuktu Scholarship": "Mali Empire",
  "Songhai Empire": "Songhai Empire",
  "Minoan Civilization": "Minoan Crete",
  "Homer's Epics": "Ancient Greece",
  "Athenian Democracy": "Ancient Greece",
  "Alexander the Great": "Kingdom of Macedon",
  "Roman Republic Founded": "Roman Republic",
  "Roman Empire": "Roman Empire",
  "Fall of Western Rome": "Roman Empire",
  "Norman Conquest of England": "Kingdom of England",
  "Newton's Principia": "Kingdom of England",
  "Gutenberg's Printing Press": "Holy Roman Empire",
  "Protestant Reformation": "Holy Roman Empire",
  "French Revolution": "Kingdom of France",
  "Columbus Reaches America": "Kingdom of Spain",
  "Industrial Revolution": "Kingdom of Great Britain",
  "Darwin's Origin of Species": "United Kingdom",
  "Fall of the Berlin Wall": "East Germany",
  "First Cities: Uruk": "Sumer",
  "Cuneiform Writing": "Sumer",
  "Code of Hammurabi": "Babylonia",
  "Persian Empire": "Achaemenid Persia",
  "Fall of Constantinople": "Byzantine Empire",
  "Islamic Golden Age": "Abbasid Caliphate",
  "Ottoman Empire Founded": "Ottoman Empire",
  "State of Israel Founded": "State of Israel",
  "Indus Valley Civilization": "Indus Valley Civilization",
  "Maurya Empire & Ashoka": "Maurya Empire",
  "Gupta Golden Age": "Gupta Empire",
  "Chola Dynasty": "Chola Dynasty",
  "Delhi Sultanate": "Delhi Sultanate",
  "Mughal Empire": "Mughal Empire",
  "Taj Mahal Built": "Mughal Empire",
  "British Raj": "British Raj",
  "Indian Independence": "Republic of India",
  "Oracle Bone Script": "Shang Dynasty",
  "Qin Unifies China": "Qin Dynasty",
  "Great Wall of China": "Qin Dynasty",
  "Han Dynasty": "Han Dynasty",
  "Invention of Paper": "Han Dynasty",
  "Tang Dynasty": "Tang Dynasty",
  "Gunpowder Invented": "Tang Dynasty",
  "Song Dynasty & Printing": "Song Dynasty",
  "Mongol Empire": "Mongol Empire",
  "Zheng He's Voyages": "Ming Dynasty",
  "Ming Dynasty": "Ming Dynasty",
  "Qing Dynasty": "Qing Dynasty",
  "People's Republic of China": "People's Republic of China",
  "Nuclear Age": "Empire of Japan",
  "Meiji Restoration": "Empire of Japan",
  "Joseon Dynasty": "Joseon",
  "Hangul Created": "Joseon",
  "Srivijaya Empire": "Srivijaya",
  "Angkor Wat": "Khmer Empire",
  "Norte Chico Civilization": "Norte Chico",
  "Olmec Civilization": "Olmec",
  "Classic Maya Civilization": "Maya Civilization",
  "Cahokia": "Cahokia",
  "Aztec Tenochtitlan Founded": "Aztec Empire",
  "Fall of the Aztec Empire": "Aztec Empire",
  "Inca Empire": "Inca Empire",
  "Fall of the Inca Empire": "Inca Empire",
  "U.S. Declaration of Independence": "United States",
  "U.S. Civil War": "United States",
  "Powered Flight": "United States",
  "Electric Light": "United States",
  "The Internet (ARPANET)": "United States",
  "The Smartphone Era": "United States",
};

// A few worked examples of citations (event title → [{ title, url }]).
const W = (slug: string) => `https://en.wikipedia.org/wiki/${slug}`;
const SOURCES_OF_EVENT: Record<string, { title: string; url: string }[]> = {
  "The Big Bang": [{ title: "Wikipedia — Big Bang", url: W("Big_Bang") }],
  "Fall of Constantinople": [
    { title: "Wikipedia — Fall of Constantinople", url: W("Fall_of_Constantinople") },
    { title: "World History Encyclopedia", url: "https://www.worldhistory.org/1453_Siege_of_Constantinople/" },
  ],
  "Columbus Reaches America": [
    { title: "Wikipedia — Voyages of Christopher Columbus", url: W("Voyages_of_Christopher_Columbus") },
  ],
  "Moon Landing": [{ title: "NASA — Apollo 11", url: "https://www.nasa.gov/mission/apollo-11/" }],
  "Crab Nebula Supernova (SN 1054)": [{ title: "Wikipedia — SN 1054", url: W("SN_1054") }],
};

// Stories: a title, blurb, colour, and an ordered list of event titles.
// prettier-ignore
const STORIES: { title: string; description: string; color: string; events: string[] }[] = [
  {
    title: "From the Big Bang to Us",
    description: "The longest story of all — from the birth of the universe to the first humans, in a handful of leaps.",
    color: "#a78bfa",
    events: [
      "The Big Bang", "First Stars Ignite", "Solar System Forms", "Earth Forms",
      "First Life", "Cambrian Explosion", "Dinosaur Extinction", "Homo sapiens Appears",
    ],
  },
  {
    title: "The Rise and Fall of Rome",
    description: "Two thousand years from a small republic to a Mediterranean empire — and its long afterlife in the East.",
    color: "#f59e0b",
    events: [
      "Roman Republic Founded", "Roman Empire", "Life of Jesus",
      "Fall of Western Rome", "Fall of Constantinople",
    ],
  },
  {
    title: "The Age of Exploration",
    description: "How blocked trade routes sent Europe to sea — and collided two hemispheres, for better and much worse.",
    color: "#2dd4bf",
    events: [
      "Zheng He's Voyages", "Fall of Constantinople", "Columbus Reaches America",
      "The Columbian Exchange", "Fall of the Aztec Empire", "Fall of the Inca Empire",
      "Transatlantic Slave Trade",
    ],
  },
  {
    title: "The Spread of Information",
    description: "From movable type to machine intelligence — each leap in copying and connecting ideas reshaped the world.",
    color: "#38bdf8",
    events: [
      "Gutenberg's Printing Press", "The Telegraph", "The Internet (ARPANET)",
      "World Wide Web", "The Smartphone Era", "Generative AI",
    ],
  },
  {
    title: "Age of Independence",
    description: "A two-century wave of self-determination that redrew the map, from the Atlantic revolutions to the end of empire.",
    color: "#f472b6",
    events: [
      "U.S. Declaration of Independence", "French Revolution", "Latin American Independence",
      "Indian Independence", "African Independence Wave", "End of Apartheid",
    ],
  },
  {
    title: "The Glory of Ancient Greece",
    description: "From Bronze-Age palaces to Alexander's empire — the wars, democracy, and philosophy that echo through the West.",
    color: "#818cf8",
    events: [
      "Minoan Civilization", "Mycenaean Greece Flourishes", "Greek Colonization Expands",
      "Solon's Reforms in Athens", "Battle of Marathon", "Battle of Thermopylae", "Battle of Salamis",
      "Athenian Democracy", "Peloponnesian War", "Trial and Death of Socrates",
      "Plato Founds the Academy", "Aristotle Founds the Lyceum", "Alexander the Great",
    ],
  },
  {
    title: "The Islamic Golden Age",
    description: "How a new faith built an empire — and turned Baghdad into the world's capital of learning, from algebra to medicine.",
    color: "#34d399",
    events: [
      "Rise of Islam", "Battle of Yarmuk", "Umayyad Caliphate", "Abbasid Caliphate",
      "Founding of Baghdad", "House of Wisdom", "Al-Khwarizmi and Algebra",
      "Avicenna's Canon of Medicine", "Ibn al-Haytham's Optics", "Mongol Sack of Baghdad",
    ],
  },
  {
    title: "The Mongol Century",
    description: "In two generations, horsemen from the steppe built history's largest contiguous empire — and reshaped Eurasia.",
    color: "#fb923c",
    events: [
      "Genghis Khan Unites Mongols", "Mongol Empire", "Mongol Sack of Baghdad",
      "Battle of Ain Jalut", "Kublai Khan Founds Yuan", "Mongol Invasions of Japan", "The Black Death",
    ],
  },
  {
    title: "The Scientific Revolution",
    description: "The two centuries when Europe learned to read nature in mathematics — from a moving Earth to natural selection.",
    color: "#22d3ee",
    events: [
      "Copernicus Proposes Heliocentrism", "Galileo's Telescope", "Harvey Describes Blood Circulation",
      "Newton's Principia", "Invention of Calculus", "Linnaean Taxonomy",
      "Franklin's Kite Experiment", "Darwin's Origin of Species",
    ],
  },
  {
    title: "The Making of Modern Japan",
    description: "From rice paddies to industrial power — courts, shoguns, seclusion, and a headlong rush into the modern age.",
    color: "#f43f5e",
    events: [
      "Yayoi Period", "Prince Shōtoku's Reforms", "Heian Period", "Genpei War", "Kamakura Shogunate",
      "Sengoku Period", "Oda Nobunaga's Campaigns", "Tokugawa Shogunate", "Sakoku Isolation Policy",
      "Meiji Restoration", "Russo-Japanese War", "Atomic Bombings of Japan",
    ],
  },
  {
    title: "The World at War",
    description: "The chain of catastrophe from a single assassination through two world wars to a fragile new order in 1945.",
    color: "#ef4444",
    events: [
      "Assassination at Sarajevo", "World War I", "Russian Revolution", "Treaty of Versailles",
      "Great Depression", "Invasion of Poland", "Battle of Britain", "Pearl Harbor",
      "Battle of Stalingrad", "D-Day Landings", "The Holocaust", "Atomic Bombings of Japan",
      "United Nations Founded",
    ],
  },
  {
    title: "Faiths That Shaped the World",
    description: "The prophets, scriptures, and schisms behind the world's great religious traditions, from Zoroaster to the Reformation.",
    color: "#c4b5fd",
    events: [
      "Zoroaster and Zoroastrianism", "The Upanishads", "Buddha", "Confucius", "Life of Jesus",
      "First Council of Nicaea", "Rise of Islam", "East-West Schism", "Guru Nanak Founds Sikhism",
      "Protestant Reformation",
    ],
  },
  {
    title: "The Making of Money",
    description: "From the first coins to cryptocurrency — how trade, banking, and crisis built the modern financial world.",
    color: "#eab308",
    events: [
      "Invention of Coinage", "Silk Road Opens", "Medici Bank Founded", "Dutch East India Company",
      "Industrial Revolution", "Wall Street Crash of 1929", "Great Depression", "Bretton Woods System",
      "Launch of the Euro", "The 2008 Financial Crisis", "Creation of Bitcoin",
    ],
  },
  {
    title: "Civilizations of the Ancient Americas",
    description: "Thousands of years of pyramids, cities, and empires across the Americas — long before any European arrived.",
    color: "#14b8a6",
    events: [
      "Peopling of the Americas", "Norte Chico Civilization", "Olmec Civilization",
      "Chavín Culture Flourishes", "Teotihuacan", "Classic Maya Civilization", "Moche Civilization",
      "Tiwanaku Empire", "Wari Empire", "Inca Empire", "Aztec Tenochtitlan Founded",
    ],
  },
  {
    title: "The Cold War",
    description: "Two superpowers, one divided world — from the ruins of 1945 through proxy wars and the Wall to the Soviet collapse.",
    color: "#f97316",
    events: [
      "United Nations Founded", "Founding of NATO", "Korean War", "Building of the Berlin Wall",
      "Cuban Missile Crisis", "Prague Spring", "Soviet-Afghan War", "Solidarity Movement in Poland",
      "Fall of the Berlin Wall", "Dissolution of the Soviet Union",
    ],
  },
  {
    title: "The Space Age",
    description: "In a single lifetime humanity went from the first satellite to robots among the stars and telescopes peering back to the dawn of the cosmos.",
    color: "#6366f1",
    events: [
      "Space Age Begins", "First Human in Space", "Moon Landing", "Voyager Grand Tour",
      "Hubble Space Telescope Launched", "Voyager 1 Enters Interstellar Space",
      "Reusable Rockets: Falcon 9 Landing", "First Crewed Commercial Spaceflight", "JWST First Images",
    ],
  },
  {
    title: "The Quantum Century",
    description: "How physics remade reality — from mysterious rays and radioactivity to the quantum world, the atom split, and the Higgs boson.",
    color: "#06b6d4",
    events: [
      "Discovery of X-rays", "Curie and Radioactivity", "Planck Introduces the Quantum",
      "Einstein's Theory of Relativity", "Rutherford's Nuclear Atom", "Bohr Model of the Atom",
      "Quantum Mechanics Formulated", "Heisenberg's Uncertainty Principle", "Discovery of Nuclear Fission",
      "Chicago Pile-1, First Nuclear Reactor", "Atomic Bombings of Japan", "Higgs Boson Discovered",
    ],
  },
  {
    title: "Conquering Disease",
    description: "Humanity's long campaign against illness — from the first vaccine and germ theory to antibiotics, transplants, and the genome.",
    color: "#22c55e",
    events: [
      "Jenner's Smallpox Vaccine", "Pasteur's Germ Theory", "Discovery of Insulin",
      "Fleming Discovers Penicillin", "Polio Vaccine", "First Human Heart Transplant",
      "Eradication of Smallpox", "HIV Identified", "Human Genome Sequenced", "mRNA Vaccines",
    ],
  },
  {
    title: "The Digital Revolution",
    description: "From a Victorian mechanical engine to thinking machines — the computers, chips, and AI that rewired modern life.",
    color: "#0ea5e9",
    events: [
      "Babbage's Analytical Engine", "The Turing Machine", "ENIAC, First Electronic Computer",
      "Invention of the Transistor", "The Integrated Circuit", "The First Microprocessor",
      "The Personal Computer", "Deep Blue Beats Kasparov", "AlphaGo Beats Lee Sedol", "Generative AI",
    ],
  },
  {
    title: "The Story of Life on Earth",
    description: "Four billion years of evolution — from the first cells and the Cambrian burst through mass extinctions and dinosaurs to our own lineage.",
    color: "#84cc16",
    events: [
      "First Life", "Photosynthesis Begins", "Great Oxidation Event", "Complex Cells (Eukaryotes)",
      "Cambrian Explosion", "Plants Colonize Land", "Tetrapods Move onto Land", "Permian Mass Extinction",
      "Age of Dinosaurs Begins", "Dinosaur Extinction", "First Mammals", "First Primates", "Hominins Diverge",
    ],
  },
];

// Multi-region reach: lanes a "global" event actually touched. Drawn as a ribbon
// linking those lanes on the timeline when the event is selected/hovered.
// Placeless global events (GPS, Bitcoin, the Space Age…) deliberately have none.
const REGIONS_OF_EVENT: Record<string, string[]> = {
  "Out of Africa": ["africa", "westasia", "southasia", "eastasia", "seasia", "europe", "americas"],
  "Silk Road Opens": ["eastasia", "southasia", "westasia", "europe"],
  "The Black Death": ["eastasia", "westasia", "europe", "africa"],
  "The Columbian Exchange": ["americas", "europe", "africa"],
  "Transatlantic Slave Trade": ["africa", "americas", "europe"],
  "The Telegraph": ["europe", "americas"],
  "1918 Influenza Pandemic": ["europe", "americas", "africa", "westasia", "southasia", "eastasia", "seasia"],
  "Great Depression": ["americas", "europe", "eastasia"],
  "World War II": ["europe", "eastasia", "seasia", "africa", "americas"],
  "Human Genome Sequenced": ["americas", "europe", "eastasia"],
  "The 2008 Financial Crisis": ["americas", "europe", "eastasia"],
  "COVID-19 Pandemic": ["eastasia", "europe", "americas", "africa", "westasia", "southasia", "seasia"],
};

// child event title → composite parent title (semantic-zoom hierarchy)
const PARENT_OF_EVENT: Record<string, string> = {
  "Invasion of Poland": "World War II",
  "Battle of Britain": "World War II",
  "Pearl Harbor": "World War II",
  "Battle of Stalingrad": "World War II",
  "The Holocaust": "World War II",
  "D-Day Landings": "World War II",
  "Nuclear Age": "World War II",
  "Assassination at Sarajevo": "World War I",
  "Battle of the Somme": "World War I",
  "Treaty of Versailles": "World War I",
  "Storming of the Bastille": "French Revolution",
  "Reign of Terror": "French Revolution",
  "Napoleon's Coup": "French Revolution",
  "Watt's Steam Engine": "Industrial Revolution",
  "First Public Railway": "Industrial Revolution",
  "The Factory System": "Industrial Revolution",
  "Pax Romana Begins": "Roman Empire",
  "Colosseum Completed": "Roman Empire",
  "Constantine Converts": "Roman Empire",
};

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const schema = readFileSync(join(__dirname, "schema.sql"), "utf8");
  await pool.query(schema);
  await pool.query("TRUNCATE events, connections, polities, stories, story_events RESTART IDENTITY CASCADE");

  // ── polities first (events reference them) ──
  const polityIdByName = new Map<string, number>();
  const polityLaneByName = new Map<string, string>();
  for (const [name, lane, start, end] of POLITIES) {
    const { rows } = await pool.query(
      `INSERT INTO polities (name, lane, start_year, end_year) VALUES ($1,$2,$3,$4) RETURNING id`,
      [name, lane, start, end],
    );
    polityIdByName.set(name, Number(rows[0].id));
    polityLaneByName.set(name, lane);
  }
  // resolve successor links in a second pass
  for (const [name, , , , successor] of POLITIES) {
    if (successor && polityIdByName.has(successor)) {
      await pool.query(`UPDATE polities SET successor_id=$2 WHERE id=$1`, [
        polityIdByName.get(name),
        polityIdByName.get(successor),
      ]);
    }
  }

  // ── enrichment (baked offline by `npm run seed:enrich`) → images + sources ──
  type Enriched = { imageUrl?: string | null; sourceUrl?: string | null };
  let enrichment: Record<string, Enriched> = {};
  try {
    enrichment = JSON.parse(readFileSync(join(__dirname, "enrichment.json"), "utf8"));
  } catch {
    console.warn("  (no db/enrichment.json — run `npm run seed:enrich` for images & sources)");
  }
  const sourcesFor = (title: string): { title: string; url: string }[] => {
    const curated = SOURCES_OF_EVENT[title] ?? [];
    const wikiUrl = enrichment[title]?.sourceUrl;
    if (wikiUrl && !curated.some((s) => s.url === wikiUrl)) {
      return [...curated, { title: `Wikipedia — ${title}`, url: wikiUrl }];
    }
    return curated;
  };

  const text = `INSERT INTO events
      (title, description, year_start, year_end, lane, category, lat, lng, importance, polity_id, sources, image_url, regions)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
    RETURNING id, title`;

  const idByTitle = new Map<string, number>();
  let linkedPolities = 0;
  let withImage = 0;
  for (const e of EVENTS) {
    const polityName = POLITY_OF_EVENT[e.t];
    let polityId: number | null = null;
    if (polityName) {
      if (!polityIdByName.has(polityName)) {
        console.warn(`  event "${e.t}" → unknown polity "${polityName}"`);
      } else if (polityLaneByName.get(polityName) !== e.lane) {
        console.warn(`  event "${e.t}" (${e.lane}) → polity "${polityName}" in a different lane`);
      } else {
        polityId = polityIdByName.get(polityName)!;
        linkedPolities++;
      }
    }
    const imageUrl = enrichment[e.t]?.imageUrl ?? null;
    if (imageUrl) withImage++;
    const { rows } = await pool.query(text, [
      e.t, e.d, e.y, e.e ?? null, e.lane, e.cat,
      e.lat ?? null, e.lng ?? null, e.imp ?? 3, polityId,
      JSON.stringify(sourcesFor(e.t)), imageUrl,
      JSON.stringify(REGIONS_OF_EVENT[e.t] ?? e.regions ?? []),
    ]);
    idByTitle.set(rows[0].title, rows[0].id);
  }

  // ── event hierarchy (parent_id) ──
  let parented = 0;
  for (const [child, parent] of Object.entries(PARENT_OF_EVENT)) {
    const cid = idByTitle.get(child);
    const pid = idByTitle.get(parent);
    if (cid == null || pid == null) {
      console.warn(`  hierarchy: missing "${cid == null ? child : parent}"`);
      continue;
    }
    await pool.query(`UPDATE events SET parent_id=$2 WHERE id=$1`, [cid, pid]);
    parented++;
  }

  let linked = 0;
  for (const [from, to, label, kind] of CONNECTIONS) {
    const a = idByTitle.get(from);
    const b = idByTitle.get(to);
    if (a == null || b == null) {
      console.warn(`  skip connection: missing "${a == null ? from : to}"`);
      continue;
    }
    await pool.query(
      `INSERT INTO connections (from_id, to_id, kind, label)
       VALUES ($1,$2,$3,$4) ON CONFLICT (from_id, to_id) DO NOTHING`,
      [a, b, kind ?? "influence", label],
    );
    linked++;
  }

  // ── stories ──
  let storyCount = 0;
  for (const s of STORIES) {
    const { rows: sr } = await pool.query(
      `INSERT INTO stories (title, description, color) VALUES ($1,$2,$3) RETURNING id`,
      [s.title, s.description, s.color],
    );
    const storyId = sr[0].id;
    let pos = 0;
    for (const title of s.events) {
      const eid = idByTitle.get(title);
      if (eid == null) {
        console.warn(`  story "${s.title}" → unknown event "${title}"`);
        continue;
      }
      await pool.query(
        `INSERT INTO story_events (story_id, event_id, position) VALUES ($1,$2,$3)
         ON CONFLICT DO NOTHING`,
        [storyId, eid, pos++],
      );
    }
    storyCount++;
  }

  const { rows } = await pool.query("SELECT count(*) FROM events");
  console.log(
    `Seeded ${rows[0].count} events (${withImage} with images), ${POLITIES.length} polities ` +
      `(${linkedPolities} events linked), ${linked} connections, ${storyCount} stories, ` +
      `and ${parented} sub-events.`,
  );
  await pool.end();
}

// Only run the seed when invoked directly (`tsx db/seed.ts`), not when imported
// by the enrichment generator.
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
