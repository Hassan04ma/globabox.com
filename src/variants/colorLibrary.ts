/**
 * Bibliothèque de couleurs GLOBABOX (mode & maroquinerie).
 * Format compact : « français | arabe | anglais | HEX[,HEX…] [| rendu] ».
 * Les HEX sont des approximations d'écran : la photo reste la référence de la teinte réelle.
 * Ce fichier n'est importé que par le serveur et l'administration, jamais par la vitrine publique.
 */
import { slugify, type LibraryColor, type SwatchKind } from './types';

const DATA: Record<string, string> = {
  noir: `Noir|أسود|Black|#000000
Noir profond|أسود عميق|Deep black|#050505
Noir mat|أسود مطفي|Matte black|#1C1C1C
Noir brillant|أسود لامع|Glossy black|#0A0A0F
Noir jais|أسود كهرماني|Jet black|#0B0B0B
Noir encre|أسود حبري|Ink black|#14151F
Noir ébène|أسود أبنوسي|Ebony black|#1B1512
Noir charbon|أسود فحمي|Charcoal black|#232323
Noir réglisse|أسود عرق السوس|Liquorice black|#1A1110
Noir onyx|أسود عقيقي|Onyx black|#0F0F0F
Noir délavé|أسود باهت|Washed black|#3A3A3C
Noir bleuté|أسود مزرق|Blue black|#10131C
Noir corbeau|أسود غرابي|Raven black|#12131A
Noir café|أسود قهوي|Coffee black|#1F1613`,
  gris: `Anthracite|رمادي فحمي|Anthracite|#383E42
Gris|رمادي|Grey|#808080
Gris clair|رمادي فاتح|Light grey|#D3D3D3
Gris foncé|رمادي غامق|Dark grey|#4A4A4A
Gris perle|رمادي لؤلؤي|Pearl grey|#C7C9C8
Gris souris|رمادي فأري|Mouse grey|#9E9E9E
Graphite|غرافيت|Graphite|#41424C
Gris ardoise|رمادي أردوازي|Slate grey|#5A6570
Gris acier|رمادي فولاذي|Steel grey|#71797E
Gris béton|رمادي إسمنتي|Concrete grey|#95958F
Gris chiné|رمادي مخلوط|Heather grey|#B2B3B5
Gris fumé|رمادي دخاني|Smoke grey|#6E7072
Gris cendré|رمادي ترابي|Ash grey|#B2BEB5
Gris galet|رمادي حصوي|Pebble grey|#B6B2A8
Gris bleuté|رمادي مزرق|Blue grey|#8495A5
Gris étain|رمادي قصديري|Pewter grey|#8A8D8F
Gris tourterelle|رمادي يمامي|Dove grey|#A9A19A
Gris orage|رمادي عاصف|Storm grey|#4F666A
Gris plomb|رمادي رصاصي|Lead grey|#5C5F62
Gris platine|رمادي بلاتيني|Platinum grey|#D9D9D6
Gris glacier|رمادي جليدي|Glacier grey|#C5CDD0
Gris mastic|رمادي معجوني|Putty grey|#B5AC9B
Gris lavande|رمادي خزامي|Lavender grey|#A5A3B2
Gris titane|رمادي تيتانيوم|Titanium grey|#878681`,
  blanc: `Blanc|أبيض|White|#FFFFFF
Blanc cassé|أبيض مكسور|Off-white|#F5F2EA
Blanc crème|أبيض كريمي|Cream white|#FFFAEC
Ivoire|عاجي|Ivory|#F6F0DC
Écru|سكري|Ecru|#EFE6D0
Blanc optique|أبيض ناصع|Optic white|#FDFEFF
Blanc neige|أبيض ثلجي|Snow white|#FFFAFA
Blanc nacré|أبيض صدفي|Pearl white|#F4F1EC
Blanc lait|أبيض حليبي|Milk white|#FBF8F0
Blanc coquille|أبيض قشري|Eggshell white|#F0EAD6
Blanc craie|أبيض طباشيري|Chalk white|#F1EFE8
Blanc porcelaine|أبيض خزفي|Porcelain white|#F2F1EE
Blanc antique|أبيض عتيق|Antique white|#FAEBD7
Blanc coton|أبيض قطني|Cotton white|#F7F5F0
Blanc os|أبيض عظمي|Bone white|#E9E1D0
Blanc magnolia|أبيض مغنوليا|Magnolia white|#F4EDE4
Blanc givré|أبيض متجمد|Frost white|#EEF3F4
Albâtre|مرمري|Alabaster|#EDEAE0`,
  beige: `Beige|بيج|Beige|#D9C3A0
Beige clair|بيج فاتح|Light beige|#EBDDC5
Beige foncé|بيج غامق|Dark beige|#B99B73
Beige sable|بيج رملي|Sand beige|#D8BF98
Champagne|شامبانيا|Champagne|#F1DDBE
Nude|لون البشرة|Nude|#E3BC9A
Greige|رمادي بيج|Greige|#BEB4A5
Taupe|توب|Taupe|#8B7D6F
Lin|كتاني|Linen|#E6DCC8
Vanille|فانيليا|Vanilla|#F3E5AB
Crème|كريمي|Cream|#FBF1D6
Beige rosé|بيج وردي|Rosy beige|#DDBFAE
Beige doré|بيج ذهبي|Golden beige|#D6B57C
Beige grisé|بيج رمادي|Grey beige|#C3B7A3
Beige désert|بيج صحراوي|Desert beige|#CDA98A
Beige avoine|بيج شوفاني|Oat beige|#DCCDB4
Beige biscuit|بيج بسكويت|Biscuit beige|#D9B88F
Beige argile|بيج طيني|Clay beige|#BFA58A
Beige nougat|بيج نوغا|Nougat beige|#CDAA84
Beige coquillage|بيج صدفي|Shell beige|#EAD6C4
Beige parchemin|بيج رقي|Parchment beige|#E8DCBE
Taupe clair|توب فاتح|Light taupe|#B3A596
Taupe foncé|توب غامق|Dark taupe|#5F544A
Mastic|معجوني|Putty|#C8BCA3
Dune|كثيب|Dune|#C6AC87
Grège|حرير خام|Raw silk|#D0C5B2
Ficelle|خيطي|String|#C9B997
Craie|طباشيري|Chalk|#EDE6D8
Sésame|سمسمي|Sesame|#DCC59E
Amande|لوزي|Almond|#EAD7BE`,
  marron: `Marron|بني|Brown|#6B4423
Marron clair|بني فاتح|Light brown|#A47148
Marron foncé|بني غامق|Dark brown|#432818
Chocolat|شوكولاتة|Chocolate|#5A3220
Chocolat noir|شوكولاتة داكنة|Dark chocolate|#33211A
Café|قهوة|Coffee|#4F3524
Espresso|إسبريسو|Espresso|#372A23
Camel|جملي|Camel|#C19A6B
Cognac|كونياك|Cognac|#9A4B22
Caramel|كراميل|Caramel|#B8733A
Noisette|بندقي|Hazelnut|#A67B52
Cappuccino|كابتشينو|Cappuccino|#A98467
Terracotta|تيراكوتا|Terracotta|#C5623F
Acajou|ماهوجني|Mahogany|#6E2C1E
Chocolat au lait|شوكولاتة بالحليب|Milk chocolate|#7F5539
Moka|موكا|Mocha|#6F4E3A
Marron glacé|كستنائي لامع|Glazed chestnut|#6E4B3A
Châtaigne|كستنائي|Chestnut|#7E4025
Tabac|تبغي|Tobacco|#8A5A33
Cannelle|قرفة|Cinnamon|#A5592A
Havane|هافاني|Havana brown|#80502F
Fauve|أسدي|Tan leather|#B4682E
Gold|عسلي جلدي|Saddle gold|#B57A3C
Miel|عسلي|Honey|#C98F3D
Noyer|جوزي|Walnut|#5C4030
Cacao|كاكاو|Cocoa|#5B3A2C
Brun|بني داكن|Deep brown|#50341F
Brun rouge|بني محمر|Red brown|#7A3B2E
Brun tourbe|بني خثي|Peat brown|#463A2E
Bois de rose|خشب الورد|Rosewood|#8E5A56
Sépia|بني داكن قديم|Sepia|#704214
Praline|برالين|Praline|#AD7A54
Écorce|لحائي|Bark|#58473B
Tan|أسمر جلدي|Tan|#D2A679
Brique|قرميدي|Brick|#A4452C
Argile|طيني|Clay|#B66A50
Rouille|صدئي|Rust|#A5401A
Vison|منكي|Mink|#8C7265
Cuir naturel|جلد طبيعي|Natural leather|#C68E5E
Marron délavé|بني باهت|Washed brown|#8D6E58`,
  rouge: `Rouge|أحمر|Red|#D0121B
Rouge cerise|أحمر كرزي|Cherry red|#B3122E
Bordeaux|عنابي|Bordeaux|#5E1224
Burgundy|برغندي|Burgundy|#7A0F2B
Grenat|عقيقي أحمر|Garnet|#71141F
Rouge vin|أحمر نبيذي|Wine red|#6B1D2E
Rouge vif|أحمر زاه|Bright red|#EE1C25
Rouge foncé|أحمر غامق|Dark red|#8B0000
Rouge carmin|أحمر قرمزي|Carmine red|#A3132F
Rouge écarlate|أحمر قاني|Scarlet red|#E32A18
Rouge rubis|أحمر ياقوتي|Ruby red|#9B111E
Rouge coquelicot|أحمر خشخاشي|Poppy red|#E1372A
Rouge brique|أحمر قرميدي|Brick red|#A63A2B
Rouge tomate|أحمر طماطم|Tomato red|#DA3B26
Rouge sang|أحمر دموي|Blood red|#7C0A0A
Rouge piment|أحمر فلفلي|Chilli red|#C11B17
Rouge cardinal|أحمر كاردينالي|Cardinal red|#B1122B
Rouge corail|أحمر مرجاني|Coral red|#E5463F
Rouge grenadine|أحمر رماني|Grenadine red|#C6303E
Rouge laque|أحمر لكي|Lacquer red|#B0100F
Lie de vin|خمري|Wine lees|#6A2B3C
Amarante|قطيفي|Amaranth|#91283B
Oxblood|أحمر داكن جلدي|Oxblood|#4A0C10
Cerise noire|كرز أسود|Black cherry|#3F0B1B
Merlot|ميرلو|Merlot|#5B1A2B`,
  rose: `Rose|وردي|Pink|#F29CB7
Rose poudré|وردي بودري|Powder pink|#E8C4C0
Rose pastel|وردي باستيل|Pastel pink|#F9D3DC
Rose gold|ذهبي وردي|Rose gold|#B76E79|metal
Fuchsia|فوشيا|Fuchsia|#D6107E
Framboise|توتي|Raspberry|#B8275A
Corail|مرجاني|Coral|#FF7256
Saumon|سلموني|Salmon|#F99682
Vieux rose|وردي عتيق|Dusty rose|#C08081
Rose clair|وردي فاتح|Light pink|#F8C8D4
Rose foncé|وردي غامق|Dark pink|#C75475
Rose bonbon|وردي حلوى|Candy pink|#F765A3
Rose fluo|وردي فسفوري|Neon pink|#FF3EA5
Rose nude|وردي طبيعي|Nude pink|#E2B6A9
Rose blush|وردي خجول|Blush pink|#EBB8B4
Rose thé|وردي شاي|Tea rose|#F0B9A8
Rose dragée|وردي لوزي|Sugared almond pink|#F4C2CB
Rose ballerine|وردي باليرينا|Ballet pink|#F3D6D5
Rose pivoine|وردي فاوانيا|Peony pink|#E0709A
Magenta|ماجنتا|Magenta|#CC2B82
Rose cendré|وردي رمادي|Ash rose|#B98C8A
Rose quartz|وردي كوارتز|Rose quartz|#EFCBCB
Rose saumoné|وردي سلموني|Salmon pink|#F4A896
Rose lilas|وردي ليلكي|Lilac pink|#E0B2D0
Rose indien|وردي هندي|Indian pink|#CB6A78
Rose flamant|وردي فلامنغو|Flamingo pink|#F78DA0
Rose shocking|وردي صارخ|Shocking pink|#FC0FA0
Rose antique|وردي أثري|Antique pink|#D3A09A
Rose sorbet|وردي سوربيه|Sorbet pink|#F48FA7
Pêche|خوخي|Peach|#FFCBA4
Litchi|ليتشي|Lychee|#F3DCDC`,
  orange: `Orange|برتقالي|Orange|#F27A1A
Orange brûlé|برتقالي محروق|Burnt orange|#BF5412
Orange clair|برتقالي فاتح|Light orange|#FAB272
Orange sanguine|برتقالي دموي|Blood orange|#D93E1D
Orange corail|برتقالي مرجاني|Coral orange|#FA7A50
Orange fluo|برتقالي فسفوري|Neon orange|#FF6A13
Orange pastel|برتقالي باستيل|Pastel orange|#FCCB9C
Mandarine|يوسفي|Tangerine|#F28A30
Abricot|مشمشي|Apricot|#F9B384
Citrouille|يقطيني|Pumpkin|#D8691E
Potiron|قرعي|Squash orange|#C85A19
Melon|شمامي|Melon|#F9A97B
Mangue|مانجو|Mango|#F6A02D
Papaye|بابايا|Papaya|#F98B5B
Cuivre orangé|برتقالي نحاسي|Copper orange|#C46A36
Safran|زعفراني|Saffron|#EE9F27
Paprika|بابريكا|Paprika|#B83A1B
Ambre|عنبري|Amber|#D98E1F`,
  jaune: `Jaune|أصفر|Yellow|#F7D117
Jaune moutarde|أصفر خردلي|Mustard yellow|#D1A11F
Jaune pastel|أصفر باستيل|Pastel yellow|#FBEFA6
Jaune citron|أصفر ليموني|Lemon yellow|#F6EA3B
Jaune clair|أصفر فاتح|Light yellow|#FBF1B8
Jaune soleil|أصفر شمسي|Sun yellow|#FBBF24
Jaune fluo|أصفر فسفوري|Neon yellow|#E6FF2B
Jaune maïs|أصفر ذروي|Corn yellow|#F3CF55
Jaune curry|أصفر كاري|Curry yellow|#C3932B
Jaune ocre|أصفر مغري|Ochre yellow|#C9892B
Jaune paille|أصفر قشي|Straw yellow|#E5D17A
Jaune beurre|أصفر زبداني|Butter yellow|#F8E9A9
Jaune mimosa|أصفر ميموزا|Mimosa yellow|#F2C94C
Jaune canari|أصفر كناري|Canary yellow|#FFEF4D
Jaune topaze|أصفر توبازي|Topaz yellow|#E4B04A
Jaune banane|أصفر موزي|Banana yellow|#F7DF77
Tournesol|دوار الشمس|Sunflower|#EDA719
Jaune miel|أصفر عسلي|Honey yellow|#DDA640`,
  vert: `Vert|أخضر|Green|#1F8A3B
Vert olive|أخضر زيتوني|Olive green|#6B6B2E
Vert kaki|أخضر كاكي|Khaki green|#7A7449
Vert militaire|أخضر عسكري|Military green|#4B5320
Vert forêt|أخضر غابي|Forest green|#1E4D2B
Vert émeraude|أخضر زمردي|Emerald green|#0E8A63
Vert sauge|أخضر مريمية|Sage green|#A3AF92
Vert menthe|أخضر نعناعي|Mint green|#ABE3C6
Vert bouteille|أخضر زجاجي|Bottle green|#0B4A3A
Vert clair|أخضر فاتح|Light green|#A6D99B
Vert foncé|أخضر غامق|Dark green|#12391F
Vert sapin|أخضر صنوبري|Fir green|#16402F
Vert anglais|أخضر إنجليزي|British green|#1B4332
Vert pistache|أخضر فستقي|Pistachio green|#BCD08A
Vert pomme|أخضر تفاحي|Apple green|#7DB72F
Vert anis|أخضر يانسوني|Anise green|#C6D65B
Vert citron|أخضر ليموني|Lime green|#A8D600
Vert fluo|أخضر فسفوري|Neon green|#4CFF35
Vert pastel|أخضر باستيل|Pastel green|#C9E8C4
Vert d'eau|أخضر مائي|Water green|#B6DAC9
Vert jade|أخضر يشمي|Jade green|#2F9E77
Vert malachite|أخضر ملكيت|Malachite green|#1A6E50
Vert mousse|أخضر طحلبي|Moss green|#6A7440
Vert fougère|أخضر سرخسي|Fern green|#4F7942
Vert prairie|أخضر مرجي|Meadow green|#4CA64C
Vert amande|أخضر لوزي|Almond green|#AEBF93
Vert céladon|أخضر سيلادون|Celadon green|#A9CBB0
Vert eucalyptus|أخضر كاليبتوس|Eucalyptus green|#7E9F8D
Vert canard|أخضر بطي|Duck green|#045A5B
Vert cactus|أخضر صباري|Cactus green|#5B7F56
Vert lichen|أخضر أشني|Lichen green|#9AA680
Vert tilleul|أخضر زيزفوني|Linden green|#B6BE6A
Vert impérial|أخضر إمبراطوري|Imperial green|#00563B
Vert matcha|أخضر ماتشا|Matcha green|#9BAF62
Vert avocat|أخضر أفوكادو|Avocado green|#56692F
Vert aqua|أخضر مائي فاتح|Aqua green|#6CCDB4`,
  bleu: `Bleu|أزرق|Blue|#1F5FBF
Bleu marine|أزرق بحري|Navy blue|#14213D
Bleu ciel|أزرق سماوي|Sky blue|#9CCBEE
Bleu roi|أزرق ملكي|Royal blue|#1D3FBB
Bleu nuit|أزرق ليلي|Midnight blue|#10162F
Bleu électrique|أزرق كهربائي|Electric blue|#0A4DFF
Bleu pétrole|أزرق بترولي|Petrol blue|#12525F
Bleu pastel|أزرق باستيل|Pastel blue|#BDD9EE
Turquoise|فيروزي|Turquoise|#2CC4BD
Denim|دنيم|Denim|#3F5E86
Bleu clair|أزرق فاتح|Light blue|#A9CDEB
Bleu foncé|أزرق غامق|Dark blue|#0C2461
Bleu canard|أزرق بطي|Teal blue|#04687A
Bleu glacier|أزرق جليدي|Ice blue|#D3EAF2
Bleu cobalt|أزرق كوبالت|Cobalt blue|#0A47AB
Bleu indigo|أزرق نيلي|Indigo blue|#2E2F6E
Bleu saphir|أزرق ياقوتي|Sapphire blue|#12419E
Bleu outremer|أزرق لازوردي|Ultramarine blue|#2A2F9E
Bleu Majorelle|أزرق ماجوريل|Majorelle blue|#5447D4
Bleu azur|أزرق لازوردي فاتح|Azure blue|#2F8FE0
Bleu acier|أزرق فولاذي|Steel blue|#4A7FA7
Bleu ardoise|أزرق أردوازي|Slate blue|#4B6079
Bleu gris|أزرق رمادي|Grey blue|#7C93A8
Bleu lavande|أزرق خزامي|Lavender blue|#A9B5E6
Bleu paon|أزرق طاووسي|Peacock blue|#05607D
Bleu lagon|أزرق بحيري|Lagoon blue|#22A7C4
Bleu océan|أزرق محيطي|Ocean blue|#0B5E8E
Bleu horizon|أزرق أفقي|Horizon blue|#8BB4D3
Bleu bébé|أزرق طفولي|Baby blue|#C5E1F2
Bleu minéral|أزرق صخري|Mineral blue|#5D8AA0
Bleu orage|أزرق عاصف|Storm blue|#3E5566
Bleu jean|أزرق جينز|Jean blue|#5479A6
Bleu jean délavé|جينز باهت|Washed denim|#93AEC9
Bleu jean brut|جينز خام|Raw denim|#1F2C48
Bleu fluo|أزرق فسفوري|Neon blue|#1FB6FF
Bleu bleuet|أزرق قنطريوني|Cornflower blue|#6A8FE5
Bleu encre|أزرق حبري|Ink blue|#1A2A4B
Cyan|سماوي مخضر|Cyan|#17BDD6
Aigue-marine|زبرجدي|Aquamarine|#8FDCCF
Turquoise clair|فيروزي فاتح|Light turquoise|#9FE3DE
Turquoise foncé|فيروزي غامق|Dark turquoise|#0E8E8E`,
  violet: `Violet|بنفسجي|Purple|#6A2C91
Lavande|خزامي|Lavender|#C3B1E1
Lilas|ليلكي|Lilac|#C8A2C8
Mauve|موف|Mauve|#B784A7
Prune|برقوقي|Plum|#5B2245
Violet clair|بنفسجي فاتح|Light purple|#B79AD8
Violet foncé|بنفسجي غامق|Dark purple|#3C1361
Violet pastel|بنفسجي باستيل|Pastel purple|#D9C8EC
Violet améthyste|جمشتي|Amethyst purple|#8E5FBE
Violet byzantin|بنفسجي بيزنطي|Byzantine purple|#7A1F6E
Violet royal|بنفسجي ملكي|Royal purple|#5A2CA0
Aubergine|باذنجاني|Aubergine|#3B1C32
Cassis|كشمشي أسود|Blackcurrant|#4A1735
Figue|تيني|Fig|#55354A
Raisin|عنبي|Grape|#5D3463
Myrtille|توت أزرق|Blueberry|#3F3C6B
Glycine|وستارية|Wisteria|#B9A5DA
Orchidée|أوركيدي|Orchid|#C77DC4
Parme|بارمي|Parma violet|#CDB5DB
Mûre|توت بري|Blackberry|#43182F
Héliotrope|هليوتروب|Heliotrope|#9D6FC2
Iris|سوسني|Iris|#5D4FBF
Violine|بنفسجي محمر|Violine|#8A2A68
Bois de violette|خشب بنفسجي|Violet wood|#6B4C5E`,
  metal: `Argenté|فضي|Silver|#C0C0C0|metal
Doré|ذهبي|Gold tone|#C9A227|metal
Cuivré|نحاسي|Copper|#B87333|metal
Bronze|برونزي|Bronze|#8C6239|metal
Métallisé|معدني|Metallic|#9A9CA3|metal
Doré clair|ذهبي فاتح|Light gold|#E3C878|metal
Doré vieilli|ذهبي معتق|Antique gold|#A3813B|metal
Doré champagne|ذهبي شامبانيا|Champagne gold|#DCC59A|metal
Argenté vieilli|فضي معتق|Antique silver|#8E8E8A|metal
Platine|بلاتيني|Platinum|#E3E3E1|metal
Canon de fusil|معدني داكن|Gunmetal|#3B3F45|metal
Laiton|نحاس أصفر|Brass|#B59A46|metal
Bronze foncé|برونزي غامق|Dark bronze|#59402A|metal
Chrome|كروم|Chrome|#D5D9DC|metal
Acier inoxydable|فولاذ مقاوم للصدأ|Stainless steel|#B4B8BB|metal
Ruthénium|روثينيوم|Ruthenium|#55575C|metal
Bleu métallisé|أزرق معدني|Metallic blue|#46638C|metal
Rouge métallisé|أحمر معدني|Metallic red|#9A2A33|metal
Vert métallisé|أخضر معدني|Metallic green|#3F6B58|metal
Rose métallisé|وردي معدني|Metallic pink|#D79AA9|metal
Noir métallisé|أسود معدني|Metallic black|#26282C|metal`,
  motif: `Bicolore|ثنائي اللون|Two-tone|#111111,#F2EAD8|split
Tricolore|ثلاثي الألوان|Three-tone|#5E1224,#F2EAD8,#14213D|split
Multicolore|متعدد الألوان|Multicolour|#D0121B,#F27A1A,#F7D117,#1F8A3B,#1F5FBF,#6A2C91|split
Noir et blanc|أسود وأبيض|Black and white|#000000,#FFFFFF|split
Beige et noir|بيج وأسود|Beige and black|#D9C3A0,#000000|split
Marron et beige|بني وبيج|Brown and beige|#6B4423,#D9C3A0|split
Camel et noir|جملي وأسود|Camel and black|#C19A6B,#000000|split
Bleu marine et blanc|أزرق بحري وأبيض|Navy and white|#14213D,#FFFFFF|split
Rouge et noir|أحمر وأسود|Red and black|#D0121B,#000000|split
Noir et doré|أسود وذهبي|Black and gold|#000000,#C9A227|split
Blanc et doré|أبيض وذهبي|White and gold|#FFFFFF,#C9A227|split
Gris et noir|رمادي وأسود|Grey and black|#808080,#000000|split
Dégradé|متدرج|Gradient|#5E1224,#E8C4C0|gradient
Dégradé bleu|متدرج أزرق|Blue gradient|#14213D,#9CCBEE|gradient
Dégradé beige|متدرج بيج|Beige gradient|#6B4423,#EBDDC5|gradient
Dégradé gris|متدرج رمادي|Grey gradient|#232323,#D3D3D3|gradient
Dégradé rose|متدرج وردي|Pink gradient|#C75475,#F9D3DC|gradient
Irisé|قزحي|Iridescent|#C3B1E1,#9FE3DE,#F9D3DC,#FBEFA6|gradient
Tie and dye|تاي داي|Tie-dye|#1F5FBF,#F29CB7,#F7D117|gradient
Imprimé léopard|نقشة فهد|Leopard print|#C68E4E,#2B1A10|leopard
Léopard gris|فهد رمادي|Grey leopard|#B6B2A8,#232323|leopard
Imprimé floral|نقشة أزهار|Floral print|#F3E9DC,#C75475,#4F7942|floral
Floral sombre|أزهار داكنة|Dark floral|#14213D,#E8C4C0,#7E9F8D|floral
Zèbre|زيبرا|Zebra|#FFFFFF,#0B0B0B|zebra
Python|أفعى بايثون|Python|#CFC4AC,#4F4538|python
Crocodile|تمساح|Crocodile|#5A3220,#33211A|python
Vache|بقري|Cow print|#FFFFFF,#2A1D17|leopard
Camouflage|تمويه|Camouflage|#7A7449,#33401F|leopard
Carreaux|مربعات|Checks|#D9C3A0,#5A3220|checks
Vichy noir|فيشي أسود|Black gingham|#FFFFFF,#111111|checks
Vichy rouge|فيشي أحمر|Red gingham|#FFFFFF,#D0121B|checks
Tartan|ترتان|Tartan|#A3132F,#12391F|checks
Prince de Galles|أمير ويلز|Prince of Wales check|#B2B3B5,#4A4A4A|checks
Pied-de-poule|سن الكلب|Houndstooth|#F5F2EA,#111111|checks
Damier|رقعة الشطرنج|Checkerboard|#EBDDC5,#6B4423|checks
Rayures|خطوط|Stripes|#FFFFFF,#14213D|stripes
Rayures noires|خطوط سوداء|Black stripes|#FFFFFF,#111111|stripes
Rayures rouges|خطوط حمراء|Red stripes|#FFFFFF,#D0121B|stripes
Monogramme|مونوغرام|Monogram|#6B4423,#D6B57C|monogram
Monogramme noir|مونوغرام أسود|Black monogram|#111111,#8E8E8A|monogram
Pois|منقط|Polka dots|#111111,#FFFFFF|dots
Pois blancs|نقاط بيضاء|White polka dots|#14213D,#FFFFFF|dots
Imprimé cachemire|نقشة بيزلي|Paisley print|#7A0F2B,#D6B57C|floral
Transparent|شفاف|Transparent|#F7FAFB,#DDE6EA|checks`,
};

export const COLOR_FAMILIES: Array<{ id: string; fr: string; ar: string; en: string; hex: string }> = [
  { id: 'noir', fr: 'Noirs', ar: 'أسود', en: 'Blacks', hex: '#000000' },
  { id: 'gris', fr: 'Gris', ar: 'رمادي', en: 'Greys', hex: '#808080' },
  { id: 'blanc', fr: 'Blancs', ar: 'أبيض', en: 'Whites', hex: '#FFFFFF' },
  { id: 'beige', fr: 'Beiges', ar: 'بيج', en: 'Beiges', hex: '#D9C3A0' },
  { id: 'marron', fr: 'Marrons', ar: 'بني', en: 'Browns', hex: '#6B4423' },
  { id: 'rouge', fr: 'Rouges', ar: 'أحمر', en: 'Reds', hex: '#B3122E' },
  { id: 'rose', fr: 'Roses', ar: 'وردي', en: 'Pinks', hex: '#F29CB7' },
  { id: 'orange', fr: 'Oranges', ar: 'برتقالي', en: 'Oranges', hex: '#F27A1A' },
  { id: 'jaune', fr: 'Jaunes', ar: 'أصفر', en: 'Yellows', hex: '#F7D117' },
  { id: 'vert', fr: 'Verts', ar: 'أخضر', en: 'Greens', hex: '#1F8A3B' },
  { id: 'bleu', fr: 'Bleus', ar: 'أزرق', en: 'Blues', hex: '#1F5FBF' },
  { id: 'violet', fr: 'Violets', ar: 'بنفسجي', en: 'Purples', hex: '#6A2C91' },
  { id: 'metal', fr: 'Métallisés', ar: 'معدني', en: 'Metallics', hex: '#C9A227' },
  { id: 'motif', fr: 'Multicolores & motifs', ar: 'متعدد الألوان ونقوش', en: 'Multicolour & patterns', hex: '#D0121B' },
];

export const BUILTIN_COLORS: LibraryColor[] = Object.entries(DATA).flatMap(([family, block]) =>
  block.split('\n').map(line => {
    const [fr, ar, en, hexes, kind] = line.split('|');
    return { id: slugify(fr), name: { fr, ar, en }, hex: hexes.split(','), kind: (kind || 'solid') as SwatchKind, family, active: true, builtin: true };
  }));
