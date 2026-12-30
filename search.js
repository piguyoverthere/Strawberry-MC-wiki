const pages = [
    { title: "Home", href: "home-index.html", keywords: "about strawberry mc" },
    { title: "Ideas", href: "ideas.html", keywords: "mc controversy resolver ideas votes approve disapprove suggestions" },
    { title: "Threads & Debates", href: "discussions.html", keywords: "mc controversy resolver debates threads discussions archive" },
    { title: "PDF Documents", href: "documents.html", keywords: "pdf open source documents versions older history download mc controversy resolver" },
    { title: "About", href: "about.html", keywords: "about strawberry mc wiki" },
    { title: "Docs", href: "docs.html", keywords: "docs documents formal articles blogs papers writing specifications design notes" },
    { title: "Dictionaries", href: "dictionaries.html", keywords: "dictionary dictionaries words definitions slang terms glossary vocabulary inside jokes meanings" },
    { title: "Queue", href: "queue.html", keywords: "queue join joining waiting approval approve members new people reason requests" },
    { title: "Changelog", href: "changelog.html", keywords: "changelog patches patch notes site updates new features fixes history" },
    { title: "All Pages", href: "all-pages.html", keywords: "all pages index list alphabetical a-z directory contents" },
    { title: "Archives", href: "archives.html", keywords: "archive archives deleted ideas old debates threads restore" },
    { title: "To Do", href: "todo.html", keywords: "to do todo unresolved incomplete coming soon pages resolve unfinished" },
    { title: "Bug Tracker", href: "bugs.html", keywords: "bugs report issues crash broken status resolved confirmed reviewing unresolved intended critical major minor" },
    { title: "Log in", href: "login.html", keywords: "login sign in register account username password sign up" },
    { title: "Notifications", href: "notifications.html", keywords: "updates changes recent activity new pages edits votes approvals comments replies" },
    { title: "Credits", href: "credits.html", keywords: "copyright editors authors" },
    { title: "Admin Settings", href: "page-admin-settings.html", keywords: "lobby operator permissions gamerules" },
    { title: "Abyssal Plains", href: "page-abyssal-plains.html", keywords: "void biome barren voidstone" },
    { title: "Cavalier Hives", href: "page-abandonned-cavalier-hive.html", keywords: "cavalier abandoned active hive structure mud void" },
    { title: "Cavalier Mud", href: "page-cavalier-mud.html", keywords: "cavalier hive material mud voidstone" },
    { title: "Crystal Hollows", href: "page-crystal-hollows.html", keywords: "cave dendrite garnet" },
    { title: "Crystalline Calcite", href: "page-crystalline-calcite.html", keywords: "crystal block cave" },
    { title: "Deceiver's Trap", href: "page-deceivers-trap.html", keywords: "void mushroom abyss sinkhole deceiver" },
    { title: "Dechite Ore", href: "page-dechite.html", keywords: "voidstone peaks ore shards chunks raw depth worm monolith teargrass" },
    { title: "Dendrite blocks", href: "page-dendrite.html", keywords: "crystal hollows teal blocks logs" },
    { title: "Eric", href: "page-eric.html", keywords: "parabola mode exclusive" },
    { title: "Garnet Nodule", href: "page-garnet-nodule.html", keywords: "crystal hollow riverbed block" },
    { title: "Lobby: Settings", href: "page-lobby.html", keywords: "admin spawn world selector configuration" },
    { title: "Malnourished", href: "page-malnourished.html", keywords: "realism food nutrition effect hunger blindness infested poison slowness weakness mining fatigue" },
    { title: "Methods of Beating Strawberry MC", href: "page-methods-of-beating-game.html", keywords: "gameplay method classic eric better beating game vanilla dragon the new inspired way minecraft start same crafting eye ender instead requires materials elemental strongholds only needed since collector unresolved version void dimension enabled beat player must visit places importance map desert temple jungle ice palace nether coming eric\u0027s early stage speedrun normal other recipes eyes now require prismarine shard wind charge bomb blaze" },
    { title: "Mother Depth Worm", href: "page-mother-depth-worm.html", keywords: "boss mob monolith secret room void worm fight" },
    { title: "Mycquests", href: "page-mycquests.html", keywords: "parabola mode exclusive quests mycolandra" },
    { title: "Naturalist", href: "page-naturalist.html", keywords: "parabola mode exclusive" },
    { title: "Ocean Monument Changes", href: "page-ocean-monument-update.html", keywords: "ocean monument ocean abyss points of puzzle jigsaw key copper grate ancient prismarine temple ice ancient of" },
    { title: "Parabola Mode", href: "page-parabola-mode.html", keywords: "april fools difficulty rename butter copper the pebble parabola mode exclusive rock enchanted guide to fibers of southern western book spawns with unobtainable command depressed deep frier lead dinnerbone hoe villager long hair yap text speech farmer chest name tag longest item waxed cracked weathered polished prismarine golem statue stairs shard stick 168 characters chiseling chisel hammer chorite ingot blocks chiseled extremely painstakingly detailed variants australia ore badlands block on school table craft iq points phoenix sc sulphur cube point stair red dyed egg meme edible hero village 127 two minutes netherite carved pumpkin sulfur trials teleport sky nephrite villagers water bucket totem undying falling land mlg mining mobs passive neutral left click eat hunger cardinal direction brushing obsidian or brush bricks exposed stone crying raw form diamond ruined portal sticks tools iron pickaxe crafting durability efficiency damage campfires hostile daylight smelt metallic ores five days killing logs wood wooden materials cannot mined killed batchedling device mr batchelder sawmill stonecutter planks slabs vertical fences doors trapdoors soul sand souls instant kill natural entity spawn silk touch shearing wool wither skeleton skull bogged parched stray eatin some thes ol manipulate end game corrupted anchovy flying purple fish dawn fishing rod food random status effect death isosceles triangle mob nugget inventory cage throw chase abyss angry dig bedrock scamming trampling farm structure swords noobular harpoonism melee weapon harpoonable federated states micronesia naturalist domain cloud house uuid trained documentation raven" },
    { title: "Phoenix Nest", href: "page-phoenix-nest.html", keywords: "phoenix fire bird nest" },
    { title: "Phoenix", href: "page-phoenix.html", keywords: "fire bird parrot warped crimson nether animal mob entity" },
    { title: "Prismatic Sensor", href: "page-prismatic-sensor.html", keywords: "ocean monument block sensor broken blocks griefing active deactivated water dragon prismatic sensors same deep blue matrix light panels instead ones these allow" },
    { title: "Realism Mode", href: "page-realism-mode.html", keywords: "difficulty survival realism food mechanics crafting flint bed biomes furnace" },
    { title: "Shade", href: "page-shade.html", keywords: "void mob invincible darkness light levels footsteps ambience voidstone" },
    { title: "Snatcher Grappling Hook", href: "page-snatcher-grappling-hook.html", keywords: "snatcher snatchling claw hook elytra travel" },
    { title: "Snatchling Cloak", href: "page-snatchling-cloak.html", keywords: "snatcher camouflage membrane armor" },
    { title: "The Void", href: "page-the-void.html", keywords: "dimension voidstone tears abyss void abyssal plains echoing deep variant pools islands stone block matrix peaks even features there one close overworld biome its" },
    { title: "Temple of Gods", href: "page-temple-of-gods.html", keywords: "parabola mode exclusive temple structure gods" },
    { title: "Void Carp", href: "page-void-carp.html", keywords: "void fish tears abyssal teargrass" },
    { title: "Voidal Abandoned Camp", href: "page-voidal-abandoned-camp.html", keywords: "voidal abandoned camp structure voidstone talus void duff chest pits abyssal plains" },
    { title: "Void Tears", href: "page-void-tears.html", keywords: "corrosive liquid voidal shroud light vaporize pools" },
    { title: "Abyss", href: "page-voidal-abyss.html", keywords: "void sinkhole voidout deceiver" },
    { title: "Voidal Shroud", href: "page-voidal-shroud.html", keywords: "effect void tears cavalier vision gray light damage" },
    { title: "Voidstone Peaks", href: "page-voidstone-peaks.html", keywords: "voidstone peaks void biome mob" },
    { title: "Warped/Crimson Snatcher", href: "page-warped-crimson-snatcher.html", keywords: "snatcher arthropod warped forest claw cloak" },
    { title: "Snatchling", href: "page-warped-crimson-snatchling.html", keywords: "snatchling snatcher membrane warped crimson" },
    { title: "Water Dragon", href: "page-water-dragon.html", keywords: "ocean monument mob key prismarine cylinder cutscene" },
    { title: "Water and Stamina", href: "page-water-and-stamina.html", keywords: "thirst hydration water stamina poison muddy purified saline bottle canteen" },
    { title: "Pre-Installed Resource Packs", href: "page-pre-installed-resource-packs.html", keywords: "pre installed resource packs developer posterized realistic" },
    { title: "Crimson Forest", href: "page-crimson-forest.html", keywords: "crimson forest warped entities phoenix neutral parrot like mob found nests large fungus light any adjacent block item fire size slab phoenixes" },
    { title: "Warped Forest", href: "page-warped-forest.html", keywords: "warped forest crimson entities phoenix neutral parrot like mob found nests large fungus light any adjacent block item fire size slab phoenixes" },
    { title: "Corrupted Angel", href: "page-corrupted-angel.html", keywords: "corrupted angel variant larger size more desaturated texture other side however closely resembling void halo prominent head half white yellowish rendered emissive" },
    { title: "Echo Shrine", href: "page-echo-shrine.html", keywords: "echo shrine structure generates voidstone peaks biome echoing deep contains voidal vault feature opened depth worm key various rare loot including dechite" },
    { title: "Oceans", href: "page-oceans.html", keywords: "blocks ancient prismarine block mined does trigger array prismatic sensors within ocean monument sensor" },
    { title: "Alpine Meadowlands", href: "page-alpine-meadowlands.html", keywords: "alpine meadowlands relatively uncommon biome generating cold areas typically near jagged peaks windswept taiga borders weirdness index these biomes found" },
    { title: "Clover Glades", href: "page-clover-glades.html", keywords: "clover glades new biome consisting many different plants animals fungi materials generate areas intermediate temperature noise high humidity vegetation sparse patches oak clovers plant block hitbox same selection box leaf litter wildflowers cherry petals etc natural mined will drop either being most 3-leaf leaved items obtained mining naturally grown chance dropping note looting shears still use proportions rate ratios 4-leaf rare uncommon item yellow hover text hotbar inventory menu using once acquired" },
    { title: "Desert", href: "page-desert.html", keywords: "desert dry conditions limited food supply lack anything except sand cacti makes useless undesirable biome most players will avoid rarely use however scorched caves cave generate under deserts consists coarse dirt sandstone patches stone exposed fossil sandstones well giant walls new variant identified nbt tag only visible creative mode texture nearly identical regular way identify survival hammer point fossilized crystal hollows intersection where garnet calcite make crystals spawn normal large fossils adorned diamond emerald palm trees fig tree superflat world species mostly upright trunks shady leaves realism used leaf vests contain special unique diagonal bracts central petiole along string rope craft prevent player overheating hot coconuts coconut falling unripened damage knock down sword shears axe throwing projectile pvp snowballs knockback planting gravel hadal mediums red artificial sapling halves glass bottle water milk fiber evaporator fermenter bowls watermelon smoothie oil pistons lubricant gem cutter candles" },
    { title: "Oases", href: "page-oases.html", keywords: "oases small large jungle farms irrigation water pools desert wells villages palm trees thunder roses salinity canals docks desert oasis" },
    { title: "Desert Villages", href: "page-desert-villages.html", keywords: "desert villages tall houses tower house consists single bed bottom long staircase top chest somewhere middle make these easier renovate spiral will sides town centers vanilla minecraft players names fountain well left fig1 right fig2 fig3 marketplace stands encompassed agoras agora shelf like one where villagers display items same profession shares meeting place stair benches glazed terracotta centerpiece stairs oasis planks generating specified biome now use palm charred instead jungle materials allows more wood oriented designs plank roofs thunder rose roses rare plants sometimes observed near water under trees copper rich mountaintops emit lightning particles goat horn ingots straw golem hay bales pumpkin defend harvest crops" },
    { title: "Desert Temples", href: "page-desert-temples.html", keywords: "desert temples improved strawberry minecraft generate half as often vanilla larger loot containers treasure rooms t tet d long stairs mosaics basement opus waypoint casting cauldron branches room puzzles branch 1 2 3 calibrated sensors observers suspicious ancient sand key fragments mancer lava parkour pressure plates piston doors weight puzzle block native affected gravity unlike other blocks does trigger embedded within structure temple allowing placed broken" },
    { title: "Opus", href: "page-desert-temples.html#opus", keywords: "opus room located front center first floor desert temple area where paths all branches pyramid conjunct waypoint casting cauldron key crafted each" },
    { title: "Desert Temple Branches", href: "page-desert-temples.html#branches", keywords: "desert temple branches room puzzles branch 1 branch 2 branch 3 treasure rooms key fragments mancer calibrated sensors observers suspicious sand ancient sand piston doors lava parkour weight puzzle" },
    { title: "Mancer", href: "page-mancer.html", keywords: "mancer summon fight sequence once key inserted yellow shock particles eject out casting cauldron better name coming soon start gather together form chestplate of the storm rare found chest after beating allows player damage players metallic metal gear during rain thunderstorms snow mobs water precipitation" },
    { title: "Dappled Forests", href: "page-dappled-forests.html", keywords: "dappled forests groundcover shelf fungi generation modified instead only generating fallen logs now generate live poplar spruce trees planks found tent camp sites coming new tree composition forest biome contains birch more scattered leaves other yellowish green color like acacia savannah falling leaf" },
    { title: "Forests", href: "page-forests.html", keywords: "forests features sloped stone talus taluses new generating abundantly wooded grassy areas following biomes windswept birch hills forest old growth mutated dark oak juniper trees rare scattered across adjacent low humidity value upon generation still sufficient vegetation continents bear twisted berry berries nutritious type obtained right clicking fruiting tree leaves grow flowering chance spawn instead normal these used triple pie stoneshrooms specialized bracket shelf fungi generate exposed cobblestone slowly decaying gravel coarse dirt fruit under shade due tough stoneshroom decay inoculated blocks will other chart deepslate basalt tuff granite diorite calcite andesite mossy cracked log inoculation and spore vials artificially using crafted potions regeneration raw block become mycenated start growing light see special newly added bucolic decorative found throughout including all variants pale crafting recipes tools just like stones craft table mossy/cracked after moss grows turns either turned putting furnace created carpets now creep logs creating" },
    { title: "Jungles", href: "page-jungles.html", keywords: "jungles features foothill jungle talus consist piles loose debris forming right triangles base steep cliffs such exposed limestone outcrop these contain gravel environmental grouping existing temples now clustered mountain tops more present within radius 100 blocks merged larger temple high elevation areas very pearlescent vine vines parasitic native biomes temperature humidity will slowly creep large trees until entire tree covered spread via loot table harvested tool silk touch block shears berry note looting enchantment affects drop any item other specified above berries obtained shearing ripe signified green color unless enchanted witch causes orchid roots vegetal flower itself chance per tick collisionless placement oriented bounding box only tagged following" },
    { title: "Montane Jungles", href: "page-montane-jungles.html", keywords: "montane jungles new variant replace existing jungle generation these feature mountains going all way level 300 some places around basins extreme altitude" },
    { title: "Jungle Orchid", href: "page-jungle-orchid.html", keywords: "jungle orchid epiphytic flowering plant growing horizontally root block generating trunks large trees across areas value coordinate 150 montane jungles these orchids" },
    { title: "Pistol Plant", href: "page-pistol-plant.html", keywords: "pistol plant plants vegetal block carnivorous predating ocelots parrots see procedures other rodents mid high elevations ranging levels 100 270 pistolplantdetector these" },
    { title: "Rock Lichen", href: "page-rock-lichen.html", keywords: "rock lichen slow spreading placement oriented mat forming naturally generating organism group populating covering limestone outcrops cliffs exposed stone blocks more common" },
    { title: "Inferno Wastelands", href: "page-inferno-wastelands.html", keywords: "inferno wastelands new biome nether consisting charred woods blocks ash lilies rifts ground form canyons lava present inside groundcover lily fireproof species roots plant fibrous regrow another after burning stems used make high quality completely fire resistant material known propogation propagated ways silk touch tools harvest tuber replanted following netherack basalt crimson warped nylium layers right parchment coating cover wooden materials prevent catching upside compared wood flammability index blockbench crafted drying trenches valleys steep sides containing magma valley bottom scattered across treacherous cross without having embers shooting crosser coated propagation netherrack" },
    { title: "Swamps", href: "page-swamps.html", keywords: "swamps lily pads small variant regular generated any non saline body water players cannot stand frogs frog pathfinding changes now higher chance" },
    { title: "Fresh Bodies Of Water", href: "page-fresh-bodies-of-water.html", keywords: "fresh bodies water lakes instead being river suddenly widens now feature marked bounding box map menu rivers connect possibly terminate lake abruptly ending generation generate usual few exceptions make good method boat transport generated start end mind cannot spontaneously must body cascades features near swamps conjoin different heights creating waterfall biome boast flyfish fallgae many other species bring fertile silts marginal riparian algae native endemic flowing areas warm winter temperatures seasons turned harvested shears used brew swiftness potions allow" },
    { title: "Savanna", href: "page-savanna.html", keywords: "savanna dry variant biome consists areas see baobab sand coarse dirt populated sparsely trees savannas flat generate high continentalness temperature low humidity flaming forges structure mud bricks dried metal rune eye ender dragon ancient puzzles middle upper levels entrance rooms fire resistance flame armor wooden weapons tools tree credit fig model made acacia wood leaves type generates lumpy hollow interior new roughly blocks radius good starter base rope fireproof resistant planks termites usual multiple uses crafting being palatable give builders want avoid arsonists still use left fig1 termite right fig2 occupied mound behavior original searching food such leaf litter grass logs other organic matter log block created eat away center pith supports shelf mushrooms exterior variants include all except" },
    { title: "Badlands", href: "page-badlands.html", keywords: "badlands biome challenges like desert despite its greatness mining gold good live due lack resources diversity strawberry minecraft brings more interesting features village generation villages generating eroded now chance being unoccupied these spawn relative nearby exposed mineshafts contain materials such tailings realism tumbleweeds non natural entities blown direction wind high momentum will seem make never stop rolling extremely flammable catch fire easily spreading spontaneously" },
    { title: "Icy Caves", href: "page-icy-caves.html", keywords: "icy caves changes boasts fossil features diamonds obsidian pockets gravel all buried packed snow ice endemic spectrite found where glaciers coming soon" },
    { title: "Ice Temple", href: "page-ice-temple.html", keywords: "ice temple ice palace major structure icy biome cold biomes upper sanctum armored frozen chiseled cauldron lapis golem summoning spell enchanted book rune of ice ice staff lapis core blizzard rods icy watchtowers four corners lighthouse spiral staircase strays enchantment books modified arrows fire weapons cold resistant armor liquified horn storms vial" },
    { title: "Ice Staff", href: "page-ice-staff.html", keywords: "ice staff new spear like melee weapon allowing player paralyze opponent freezing once frozen paralyzed attacks metallic weapons extra damage obtained defeating" },
    { title: "Blizzard Rod", href: "page-arrow-modifications.html#shafts", keywords: "blizzard rod rods new acquired either looting ice temple killing blizzards blaze variant like wind charges breeze other materials used craft staff arrows ice cubes" },
    { title: "Icy Watchtowers", href: "page-ice-temple.html#icy-watchtowers", keywords: "icy watchtowers substructures generating corners ice temple tall lighthouse like look contain related enchantment books modified arrows fire weapons cold resistant armor" },
    { title: "Lapis Golem", href: "page-lapis-golem.html", keywords: "lapis golem summon fight boss ice temple chiseled cauldron summoning spell enchanted book upper sanctum armored frozen 35% first phase above 66.66 health attacks arm 5 10 damage thrown frozen fist 5 10 enchantment laser guardian 10 15 damage regardless armor drops enchantment tome rune ice" },
    { title: "Snowy Glade", href: "page-snowy-glade.html", keywords: "snowy glade generation spawns valleys between two mountains cold biome smaller glades found base side mountain receive large amount snow until level materials and groundcover blocks consisting packed near bottom powdered ice layers surface gravel pockets generate similar glaciers although spectrite present top area completely however only layer indistinguishable normal glacier below due carrying around ores heavily enriched all overworld varying vein size stripes made variants form resemble 102" },
    { title: "Sulfur Caves", href: "page-sulfur-caves.html", keywords: "sulfur caves hot springs remade spawn large pools water middle small side magma potent geysers edges spring geyser surface goo blocks form uncraftable unobtainable block harvested hoe obtain items along gunpowder ash cubes cube travel using frost walker now available again however instead player must place mob cage freeze rod inside" },
    { title: "Rocky Beaches", href: "page-rocky-beaches.html", keywords: "rocky beaches glowroots special plant large tap root tuber grows only close lava read hadal dirt gravel pools cold biome although some found mediums glowroot paste crafted crafting slimeballs way ignite torches made combining any type torch will melt surrounding snow icy caves ice useful exploring glacial give off" },
    { title: "Abandoned Belltower", href: "page-abandoned-belltower.html", keywords: "abandoned belltower upper chest located top cobblestone tower back structure accessed via spiral staircase originating front burnt campfire contains common loot including rotten" },
    { title: "Soul Sand Valleys", href: "page-soul-sand-valleys.html", keywords: "soul sand valleys ghost peppers usage these unique found generating near fossils read shridnite soil indicators shridinite ore veins consumed raw will bone daggers new weapons boast low attack damage extremely fast speed takes subweapon crafted similarly normal stick nugget shard modifier modifiers none charred burning copper dur iron 1dmg gold diamond 3dmg prismarine underwater bonus increased lifesteal" },
    { title: "Covenant Of Witches", href: "page-covenant-of-witches.html", keywords: "covenant witches coven ant witch hut huts now generate more frequently across swamps forests coordinates inside lead corresponding location modified using 106 covenantsize gamerule only" },
    { title: "Main End Island", href: "page-main-end-island.html", keywords: "main end island dragon fight geysers breath unresolved more needed" },
    { title: "Outer End Islands", href: "page-outer-end-islands.html", keywords: "outer end islands chorus leviathan voidal waypoints small room like underground variants generate anchors casting cauldrons endillary plants read generated top these special species endemic plant will directly above endstone silk touch needed mine propagation nectar bottle flower ripe shown bloated stem below right clicked glass resulting drunk player receive seconds 108 strawberrymc invulnerability wasps new arthropod inhabiting fruit forests highlands hives near blocks lavender color usually and horticulture/breeding horticulture breeding overworld counterparts contained artificial hive block wild radiated easily obtain wax without pellets item type harvested wasp nests using smoking method shearing note looting shears any level gives guaranteed used craft sensegrass tuberous native cultivated output redstone signal based how far away within radius tuber stems roasted delicacy found cities tubers restore hunger points bars obtained either relay chests city excavating see chorite chorine products recovery template templates smithing tables crafted netherite surrounded applied tool only once must plated pearl similar ender teleport entity struck whichever dispenser threw echowood planks green colored wood rooms highland biomes twisted ancient feel structure juniper trees leaves fall acoustics all sounds originating behind boast high reverb sound muffled came voiding rod mechanics fishing variant oceanic rods pearls strider void acquire items dimension lost dropped depth spectral passive phantom off monarch wing butterfly tamed saddled traverse banner jigsaw customized banners chest loot endlings hopling glideling warpling flyling dragon breath" },
    { title: "Echo Squid", href: "page-echo-squid.html", keywords: "echo squid new enemy only found echowood forests 110 behavior blends surrounding trees moves either player gets within block radius directly looks loot table killed item affected weighted looting shrieking gladius chorus fruit melee weapon enchanted fire aspect overriding previous statements popped recipe 111 unresolved needs radometer compass made sac radonite ingot lodestone recovery locater right clicked holding send out green pulse used locate valid ores iron ore gold raw diamond lapis lazuli beryl uncut emerald redstone dendrite garnet nodule copper nether quartz ancient debris limitations outside end dimension frequencies cause stop working like clock" },
    { title: "Decayed Echo Shrine", href: "page-echo-shrine.html#decayed-echo-shrine", keywords: "decayed echo shrine structure remains what used normal been destroyed enderman over years provides basic materials needed explore echoing deep biome these" },
    { title: "Sounds", href: "page-sounds.html", keywords: "sounds game music discs escape credit spotify laudividni toccata aran khachaturian eric xia" },
    { title: "Rendering Changes", href: "page-rendering-changes.html", keywords: "rendering changes crafting tables tabs compensate keep table organized still allowing retain many uses mod now static located bar 113 done such ui blocks items forging cobblestones hammer metal ingots crucible temperature recipes alloys equipment Java Bedrock 1300 brewing stand bedrock changed edition original java only coming soon furnace all gamemodes been output slots slot any slag realism mode product item allows selection products choosing smelt sand of non-collidable objects or entities disputed non collidable flora think agree right function used render flowers plants etc lots space improvement current cloudcover determines weather new way clouds more floating direction wind rendered via block models pure white 32x32 pixels wide precipitation sky before edge air front containing darker thicker color less light reaching terrain below note overcast occur levels breeze gust cyclone these will trigger different effects game level grass other well leaf falling particles start particle fig demonstration ping natural unique properties summoned using comscript summoning summon group 116 example (not natural) credit doctor4t cauldron with water heating bubbles cauldrons placed top heat fire campfire magma lava inside become boiled read stoneshroom hydrated" },
    { title: "Other Features", href: "page-other-features.html", keywords: "other features decorative retextures chiseled blocks sandstone creeper 117 mossy stone bricks target ring cinnabar cave spider sulfur cube red wither ell" },
    { title: "Decorative Retextures", href: "page-decorative-retextures.html", keywords: "decorative retextures chiseled blocks sandstone creeper 117 mossy stone bricks target ring cinnabar cave spider sulfur cube red wither ell mirroring its other abilities" },
    { title: "World Presets", href: "page-world-presets.html", keywords: "world presets amplified bedrock preset new accessible changing drop down menu creating edition note feature available console build height limit 500 blocks generates skyblock modified settings during creation contains floating block deep shaped island stone bottom oak tree populated top well chest nomadlife generated normal however player benefits disadvantages cannot sleep any bed did naturally generate stay enclosure store items within wool beds parkour civilization straight superflat above spawn area infinite 1x1 islands generating horizontal plane gaps small soil huts" },
    { title: "Terrain Generation", href: "page-terrain-generation.html", keywords: "terrain generation segmented method even though vanilla minecraft uses refined perlin noise biome strawberry different new will first segment entire world adjacent strongholds of the w areas weirdness consistently higher over blocks turn where amplified area allows extreme variable typically generate near superbiome block layers soil most all dirt under grass been replaced same properties darker color still naturally generates read far less" },
    { title: "Villagers And Wandering Traders", href: "page-villagers-and-wandering-traders.html", keywords: "villagers wandering traders bell mechanics vanilla minecraft only support although strawberry naturally connect villa gers unless player uses attribute modify trades cartographers ender relay exploration maps expert higher level now trade used end find relays dimension 120" },
    { title: "Wandering Traders", href: "page-villagers-and-wandering-traders.html#wandering-traders", keywords: "wandering traders trades now additionally trade sunflowers rose bushes lilacs peonies java only mycelium cocoa beans glow berries sweet juniper stoneshrooms exposed" },
    { title: "Soil And Farmland", href: "page-soil-and-farmland.html", keywords: "soil farmland crusts crust block naturally generates cracked sand poor dirt degraded limestone any other cactus grow host lichen organisms will generate fertilized sulfur crops growth speed special type found desert temples deserts badlands read tumbleweeds some beaches only blocks mud dried out biome temperature noise more spawns near mangroves come" },
    { title: "Soil Crusts", href: "page-soil-and-farmland.html#soil-crusts", keywords: "soil crusts" },
    { title: "Soil Crust", href: "page-soil-and-farmland.html#soil-crust", keywords: "soil crust block naturally generates cracked sand poor dirt degraded farmland limestone any other cactus grow crusts host lichen organisms will generate" },
    { title: "Farmland Variants", href: "page-soil-and-farmland.html#farmland-variants", keywords: "farmland variants fertilized containing yellow specks suitable growing crops speed boost applied any crop will remain rounds planted harvested after block lose" },
    { title: "Fertilized Farmland", href: "page-soil-and-farmland.html#fertilized-farmland", keywords: "fertilized farmland containing yellow specks suitable growing crops speed boost applied any crop will remain rounds planted harvested after block lose turn" },
    { title: "Poor Farmland", href: "page-soil-and-farmland.html#poor-farmland", keywords: "poor farmland been overused without proper fertilization such planting rounds crops any amendments pre existing soil blocks will degrade stunts all plant" },
    { title: "Noteblocks", href: "page-noteblocks.html", keywords: "noteblocks honey bottle used noteblock will become play longer sound normal compared sticky activated" },
    { title: "Waypoints", href: "page-waypoints.html", keywords: "waypoints overworld voidal continental superbiome local man made core teleportation potion uncrafting 1500 blocks landmark villages abandoned woodland mansion pillager outposts desert temples ocean monuments trial chambers strongholds covens end anchors ender relays chiseled cauldrons new block allows player set respawn point charged max level like nether palline casting pearl snowball any other projectile tossed cauldron direction travelling regarded degree angle plane created comes out nearest within allowing refinery name coming soon table refines even more crucial endgame item used craft chorite" },
    { title: "Chiseled Cauldrons", href: "page-chiseled-cauldrons.html", keywords: "chiseled cauldrons creation any core teleportation placed down overworld valid chunk coordinates waypoint will turn cauldron form around space present there upon" },
    { title: "Spells For Chiseled Cauldrons", href: "page-spells-for-chiseled-cauldrons.html", keywords: "spells chiseled cauldrons vials containing casted survival mode some spontaneously others take time before activating liquified horn storms vial spell once cauldron of takes seconds charge releasing thunder particles coming soon firefly angered villager after charging spectral radar near right clicking appear teleporting desired player caster chooses cho0se teleport must choose username liquid light during day will extend daylight change night normal obtained crafting glowroot paste glowstone dust stoneshroom spore read stoneshrooms used inoculate stones these first surrounding area proceed start growing undead enemies guardian crafted using prismarine shards cardinal directions table grid oceanic rods corners heart sea middle upon casting summon temporary forcefield force field I II instant cast semi transparent blue particle sphere reflects deflects ranged attacks 2.5 5 minutes 10" },
    { title: "Elemental Dragons (Wuxing)", href: "page-elemental-dragons-wuxing.html", keywords: "elemental dragons wuxing unresolved needs descriptions fire life metal nature earth" },
    { title: "Spectral Scales", href: "page-spectral-scales.html", keywords: "spectral scales obtaining spectrals sheared obtain looting shears dropping obtained killing guaranteed weapons used uses scaleplate craft type armor protection against dragon breath end geysers included gives much chainmail chestplate applies thorns any enemy scale shield new superior stats compared normal ender pearls shulker bullets all other projectiles blocks shields more durability average entities" },
    { title: "Water", href: "page-water.html", keywords: "water data values multiple new continuous float double between these salinity levels safe drink risky due dehydration being very dangerous intolerable player temperature value will only mix adjacent ground air around well biome using diffusion over evaporate instantly slower under freeze unless and dirt effects mud all soil within blocks radius block transform hadal specialized beach plants such glowroots able grow sand dirt, gravel, gravel materials special type growing medium formed level touches suspicious coarse rooted causing mediums" },
    { title: "Enchantments", href: "page-enchantments.html", keywords: "enchantments experienced converts all mob drops experience compatible mending enchantment swords axes maces daggers spears javelins tridents bows crossbows unresolved table drop i-ii amount craftsmanship i-iii iii enchant increases overall quality items forged forging hammer leans toward strong ratios metal only put hammers itself unreolved cutter i new allowing crystal ores mined pickaxes cut form gives pickaxe more durability mining such diamond ore will diamonds instead forger metallic smelted infested stone iron shock resistance found desert pyramid loot chests used evade reduce damage attacks applied any conductive weapon armor player attack attacked lifesteal allows gain enemy health attacking without having use saturation constant golden apples note these enchanted books hunting i-v comparison sharpness how better needed aimed increasing weapons against wild animals including following 129 pigs" },
    { title: "Creative Mode Inventory", href: "page-creative-mode-inventory.html", keywords: "creative mode inventory note some items different subcategories overlap inspired based off java edition split job blocks containers light more output signal comparator attached target redstone related powered power sources last category ingredients conduit nuggets nature living including spawn eggs groundcover foods spawner cage cobwebs misc stones animal plant products processed tuff such polished chiseled stairs charred burned properly having chance being generated any listed below wooden logs wood block fences planks slabs stripped striped brittle resist explosions well fire resistant will turn charcoal furnace after smelting brings total amount smeltable trees tree spread 137 mechanics now spawning saplings within radius prevent taking over world sheep cows pigs graze stop spreading fires tall appearance normal sitting top fuel dry turning shoot ember particles random directions burning longer vigorously tallFireRadiusSpread bedrock gamerule exposed stone gravel damage" },
    { title: "Forging And Mechanics", href: "page-forging-and-mechanics.html", keywords: "forging mechanics tools weapons ats attack speed 1ats wooden sword sweeping edge dur durability atk coming soon damage eff efficiency 1eff fist and obsidian enc" },
    { title: "Ash", href: "page-ash.html", keywords: "ash properties crafting gunpowder now crafted combining sulfur charcoal grid locality basalt deltas will naturally build there least blocks open air above ground accumulates layers default settings max blown away disappear after" },
    { title: "Burning", href: "page-burning.html", keywords: "burning after organic matter such logs planks leaves other flammable materials burned coming soon ash left byproduct often sitting top charred wood" },
    { title: "Ash Drops Rates", href: "page-ash-drops-rates.html", keywords: "ash drops rates following chance dropping layer upon burning coming soon layers note maxashlayers gamerule does affect produced flammable blocks logs planks" },
    { title: "Burn Morels", href: "page-burn-morels.html", keywords: "burn morels species mushroom only grow charred dirt any light level once harvested will turn coarse back normal eaten cause enflamed effect" },
    { title: "Banners", href: "page-banners.html", keywords: "banners modifiers glowstone dust now applied banner glow dark based off patterns phantom membrane membranes make background invisible leaving only pattern visible sticky walls any attribute will disappear upon breaking echo shard shards create skulk colored pulsating animation originating center boats cannot modifier made either combining bottle honey honeycomb crafting table right clicking causing drop become item directly attached like placement boat flags without placed creating sail wall stuck graffiti especially these longer mined unless silk touch tool crystal crafted amethyst quartz block shows outline middle small rhombus large top left triangle isosceles corner bottom dripstone up facing towards 135 down donut circle hole" },
    { title: "Brewing, Effects, And Potions", href: "page-brewing-effects-and-potions.html", keywords: "brewing effects potions official potion cleansing effect only obtainable through drinking bottles endillary nectar allows player immune all seconds useful preventing getting levitation shulkers changes to existing awkward now allow piglin brutes hoglins piglins survive overworld periods time last minutes used gold farms without will pathfind" },
    { title: "Potions", href: "page-potions.html", keywords: "potions recipes potion glowing lights small area around player mainly used explore void dimension crafted brewing glowroot paste night vision levitation effects no official cleansing endillary nectar immune all shulkers effect only obtainable through drinking bottles allows seconds useful preventing getting allowing hastier of see sensegrass brewed either tuber awkward using fermented spider eye alter slow falling read spectral way spectrals luck recipe inserting rabit foot item herb nausea potent sulfur block found naturally generating loot chests dungeons inside decorated pot blocks trial blindness midnight oak wing 136 paralyzation new its complementing split levels level spectrite shard slowness stop moving first famine unresolved needs better name rotten flesh redstone dust food poisoning include opponent being able consume dragon\u0027s venom dragon chorus wasp stinger bottle breath milk precursor needing rabbit clovers leaf clover thick ui for stand" },
    { title: "Pets", href: "page-pets.html", keywords: "pets echo collar craftable item crafted shards name tag leash change equipped dogs cats parrots other worn collars will same color regardless" },
    { title: "Arrow Modifications", href: "page-arrow-modifications.html", keywords: "custom arrows arrow modifiers fletching table shafts tips phoenix tail feather raven feather spectral wing wheat tumbleweed phantom membrane blaze breeze oceanic blizzard shock rods bamboo flint iron copper gold diamond prismarine echo amethyst dragon scales shears spectrite palline redstone shridnite glowroot gunpowder sponge irradiation elemental compatibility spectral range damage fire wind water ice set bonuses" },
    { title: "Phoenix Tail Feather", href: "page-arrow-modifications.html#fletching", keywords: "phoenix tail feather added arrow crafted blaze rod magnifies flame effect radius blocks used solo same shaft" },
    { title: "Wheat/Tumbleweed", href: "page-arrow-modifications.html#fletching", keywords: "wheat tumbleweed coming soon now used fletching known feather part arrow during crafting modifying preexisting using table cheap alternative feathers arrows note" },
    { title: "Spectral Wing", href: "page-arrow-modifications.html#fletching", keywords: "spectral wing wings applied arrow preexisting modifier will increase effect example blaze rod shaft fletching radius fire created upon impact" },
    { title: "Raven Feather", href: "page-arrow-modifications.html#fletching", keywords: "raven feather feathers attached arrows using fletching table will amplify all existing buff modifiers arrow well make fly further deal more damage" },
    { title: "Blaze Rod", href: "page-arrow-modifications.html#shafts", keywords: "blaze rod rods used shaft arrow made via fletching table will create blast fire upon impact radius fireball depending other materials such" },
    { title: "Breeze Rod", href: "page-arrow-modifications.html#shafts", keywords: "breeze rod rods used shaft arrow made via fletching table will create burst wind upon impact radius charge depending other materials creating" },
    { title: "Oceanic Rod", href: "page-arrow-modifications.html#shafts", keywords: "oceanic rod rods used shaft arrow will create 3x3x3 cube water upon impact set bonus creating 5x5x5 tip prismarine shard" },
    { title: "Bamboo", href: "page-arrow-modifications.html#shafts", keywords: "bamboo incorporated shaft arrow gains flexibility allows bend ricochet off walls slowly losing momentum including bouncing shields" },
    { title: "Iron Nugget", href: "page-arrow-modifications.html#arrow-tips", keywords: "iron nugget 2dmg worse aerodynamics" },
    { title: "Diamond Shard", href: "page-arrow-modifications.html#arrow-tips", keywords: "diamond shard 4dmg" },
    { title: "Copper Nugget", href: "page-arrow-modifications.html#arrow-tips", keywords: "copper nugget 1dmg worse aerodynamics 140" },
    { title: "Gold Nugget", href: "page-arrow-modifications.html#arrow-tips", keywords: "gold nugget damage modifications amplifies effects other prismarine shard arrows tip shot underwater same speed range normal arrow would land shards will" },
    { title: "Prismarine Shard", href: "page-arrow-modifications.html#arrow-tips", keywords: "prismarine shard arrows tip shot underwater same speed range normal arrow would land shards will cancel out effects blaze rods amplify create" },
    { title: "Amethyst Shard", href: "page-arrow-modifications.html#arrow-tips", keywords: "amethyst shard 2dmg shards similar echo target until dead bonus arrows deal more damage will shatter pass through brittle objects such glass" },
    { title: "Dragon Scales", href: "page-arrow-modifications.html#arrow-tips", keywords: "dragon scales applied arrow breeze rod shaft dragons scale tip will create 2x2x1 area effect modification one two only ways damage using" },
    { title: "Shears", href: "page-arrow-modifications.html#arrow-tips", keywords: "shears used tip arrow will cut through layer fibrous materials such bamboo planks 141 charred woods baobab bark groundcover downside shear arrows" },
    { title: "Palline", href: "page-arrow-modifications.html#arrow-tips", keywords: "palline tipped arrows one only ways damage ender dragon other scale damaging boss enemies tip coatings coming soon" },
    { title: "Glowroot Pastecoming Soon", href: "page-arrow-modifications.html#arrow-tips", keywords: "glowroot pastecoming soon paste plants attached tip arrow used craft spectral arrows glow effect achieved using spell" },
    { title: "Redstone Dust", href: "page-arrow-modifications.html#arrow-tips", keywords: "redstone dust see used tip dagger arrows give target irradiation effect radiation irradiated upon impact" },
    { title: "Shridnite Dust Arrow Tip", href: "page-arrow-modifications.html#arrow-tips", keywords: "shridnite dust arrow tip steals 4 health 2 hearts enemy shot gives shooter" },
    { title: "Sponge", href: "page-arrow-modifications.html#arrow-tips", keywords: "sponge absorbs water upon impact cancels out any elemental modifier arrow prismarine shard oceanic rod blizzard despawns after absorbing" },
    { title: "Ores And Minerals", href: "page-ores-and-minerals.html", keywords: "ores minerals furnace smelting mechanics read rendering slag metals metal ingot item new various attributes specifying what consists any pure alloy combinations and" },
    { title: "Metals", href: "page-metals.html", keywords: "metals metal ingot item new various attributes specifying what consists any pure alloy combinations multiple materials ingots combined each other crusavalt obtain iron refining only refined using elevated temperature blast furnaces must smelted coal charcoal charred blocks dried kelp haybales slag realism mode gold much easier forge mainly because does require furnace upgraded crafting table some ore always drop raw instead sand extraction acquired silk touch shovel better put sift will output heavy tailings divider extract" },
    { title: "Crystals", href: "page-crystals.html", keywords: "crystals amethyst dendrite crystal diamond lapis emerald red raw ore like biome chorite/chorine (end) chorite chorine end coal distributed throughout outer islands refined through blast furnace only version using armor see products distribution usage properties radonite along nether overworld stone light" },
    { title: "Ancient Dyes", href: "page-ancient-dyes.html", keywords: "ancient dyes aquamarine dye rare made turning pitcher plants plant fiber putting crafting table create found trail ruins inside pots trial chambers (dye) caramel either using torch flowers make flower sunset inferno lily coming soon chests buried large charred trees wastelands biome" },
    { title: "Weather", href: "page-weather.html", keywords: "weather eclipses event triggered through see solar eclipse chance occurring every day easy mode medium hardcore realism hard cause sun dim light level real life minutes minecraft lunar eclipse/blood moon blood strawberry full these moons indicated orangish red hue extra events during following will happen bad luck effect entire night spawning rate hostile mobs overworld creepers gain intelligence blow holes snow precipitation now instead determined original rigid function checking current biome altitude generating uses temperature cloud cover separate option location all overhead meaning world either precipitating clear only perlin noise clouds determine conditions below forecaster craftable item requiring copper ingots surrounding redstone dust sections rainy snowy overcast based forecast next days half additions fog new type before after time rain thunderstorms jungle mountain areas elevation 100 surfaces within 300 biomes 0.4 0.2 0.3" },
    { title: "Ambience (Compiled)", href: "page-ambience-compiled.html", keywords: "ambience compiled void sounds like reverbed footsteps hard stone distance faint creaking screeching background play anytime chance every tick noise often layered _1-3 _4,5 _6 raspy breaths right behind player _enter enter plays only just entered drums stop abruptly followed following sound recreated setting players waveform _drone drone far away winds droning low frequency annoy" },
    { title: "Overworld", href: "page-overworld.html", keywords: "overworld birds bird sounds now naturally occur near all trees except pale oaks especially jungle birch oak depend biome toucans paradise macaws hornbill waves wave play sand contact body water salinity echoes echoing reverberate through areas sealed deeper level echo only dark rain differently hitting muffled feel sound thunder further away will more closer louder 153" },
    { title: "Frogs", href: "page-frogs.html", keywords: "frogs frog sounds late evening dusk jungles savannahs birch forests taigas groves spruce oak dark oak mud fresh water pathfinding lily pad small lily pad" },
    { title: "Parabola Mode Features", href: "page-parabola-mode-features.html", keywords: "parabola mode features mechanics sect pebble melee weapon does 147 483 647 damage mersenne prime 1073741823 hearts applies following enchantment fire aspect" },
    { title: "GitMC", href: "page-gitmc.html", keywords: "git gitmc version tracker world chart attributes commit pull push log reload merge revert build clone repository github git bash customize remix mod mcreator terms noncommercial distribution credit" },
    { title: "ComScript", href: "page-comscript.html", keywords: "comscript name change coding language minecraft commands command blocks scripting errors syntax terminology selectors execution markers token substitution input formatting variables data mathematical operators keywords comments events files execution fetch functions" },
    { title: "Phoenix Eggs", href: "page-phoenix-eggs.html", keywords: "phoenix eggs block nest silk touch hatchling tame shoulder campfire netherrack ten minutes sticks leaf litter" },
    { title: "Eye of Render", href: "page-eye-of-render.html", keywords: "eye of render item extraordinary breeze powder render pearl" },
    { title: "Brewing: Water Swiftness", href: "page-brewing-water-swiftness.html", keywords: "brewing water swiftness" },
    { title: "Terminology: Modifier Keywords", href: "page-comscript.html#definers", keywords: "terminology modifier keywords local global get once lock" },
    { title: "Technical: Modifier Keyword List", href: "page-comscript.html#definers", keywords: "technical modifier keyword list local global get once lock" },
    { title: "Terminology: Flow Control", href: "page-comscript.html#flow-control", keywords: "terminology flow control condition statement execute commands run subcommand" },
    { title: "Input Formatting", href: "page-comscript.html#input-formatting", keywords: "input formatting unicode string binary boolean float integer packaged entity item coordinate format" },
    { title: "Test Page", href: "page-test-page.html", keywords: "test page" },
    { title: "Monthly Update on Development: November", href: "news-eric-monthly-update-on-development-november.html", keywords: "monthly update on development: november" },
    { title: "Official: License", href: "page-official-license.html", keywords: "official: license copyright information terms of service use eula privacy policy" },
    { title: "Poor and Fertile Farmland [technical]", href: "page-poor-and-fertile-farmland-technical.html", keywords: "soil dirt poor and fertile farmland [technical]" },
    { title: "Clovers [technical]", href: "page-clovers-technical.html", keywords: "clovers [technical]" },
    { title: "Teargrass [technical]", href: "page-teargrass-technical.html", keywords: "teargrass [technical]" },
    { title: "Fir [technical]", href: "page-fir-technical.html", keywords: "fir" },
    { title: "MC Controversy", href: "page-mc-controversy.html", keywords: "mc controversy" },
    { title: "Wisp [technical]", href: "page-wisp-technical.html", keywords: "wisp [technical] technical voidstone peaks guardian void bottle bottleable" },
    { title: "Dry Savanna [technical]", href: "page-dry-savanna-technical.html", keywords: "dry savanna [technical]" },
    { title: "CrystalHollowsGeneratorProcedure [raw]", href: "page-crystalhollowsgeneratorprocedure-raw.html", keywords: "crystalhollowsgeneratorprocedure [raw] crystal hollows generator procedure" },
    { title: "AmbientParticleEnchantProcedure [raw]", href: "page-ambientparticleenchantprocedure-raw.html", keywords: "ambientparticleenchantprocedure [raw] ambient particle enchant procedure" },
    { title: "ArrowEffectExecuterProcedure [raw]", href: "page-arroweffectexecuterprocedure-raw-arrow-effect-executer-procedure.html", keywords: "arroweffectexecuterprocedure [raw] arrow effect executer procedure" },
    { title: "ArrowFlightVisualsProcedure [raw]", href: "page-arrowflightvisualsprocedure-raw.html", keywords: "arrowflightvisualsprocedure [raw] arrow flight visual procedure" },
    { title: "ArrowImpactEffectsProcedure [raw]", href: "page-arrowimpacteffectsprocedure-raw.html", keywords: "arrowimpacteffectsprocedure [raw] arrow impact effects procedure" },
    { title: "CalcFletchingProcedure [raw]", href: "page-calcfletchingprocedure-raw.html", keywords: "calcfletchingprocedure [raw] calc fletching procedure" },
    { title: "CalcGemcutterOutputProcedure [raw]", href: "page-calcgemcutteroutputprocedure-raw.html", keywords: "calcgemcutteroutputprocedure [raw] calc gemcutter output procedure" },
    { title: "CalciteMountainGenerationProcedure [raw]", href: "page-calcitemountaingenerationprocedure-raw.html", keywords: "calcitemountaingenerationprocedure [raw] calcite mountain generation procedure" },
    { title: "CalculateWaypointLocationProcedure [raw]", href: "page-calculatewaypointlocationprocedure-raw.html", keywords: "calculatewaypointlocationprocedure [raw] calculate waypoint location procedure" },
    { title: "CloverMatOnBoneMealSuccessProcedure [raw]", href: "page-clovermatonbonemealsuccessprocedure-raw.html", keywords: "clovermatonbonemealsuccessprocedure [raw] clover mat on bone meal success procedure" },
    { title: "CloverMatPlacementReturnHandlerProcedure [raw]", href: "page-clovermatplacementreturnhandlerprocedure-raw.html", keywords: "clovermatplacementreturnhandlerprocedure [raw] clover mat placement return handler procedure" },
    { title: "CloverPlantProcedure [raw]", href: "page-cloverplantprocedure-raw.html", keywords: "cloverplantprocedure [raw] clover plant procedure" },
    { title: "CoconutImpactParticleHandlerProcedure [raw]", href: "page-coconutimpactparticlehandlerprocedure-raw.html", keywords: "coconutimpactparticlehandlerprocedure [raw] coconut impact particle handler procedure" },
    { title: "CoconutPlantProcedure [raw]", href: "page-coconutplantprocedure-raw.html", keywords: "coconutplantprocedure [raw] coconut plant procedure" },
    { title: "CrystalColumnGenerationProcedure [raw]", href: "page-crystalcolumngenerationprocedure-raw.html", keywords: "crystalcolumngenerationprocedure [raw] crystal column generation procedure" },
    { title: "DeadFirGenerationProcedure [raw]", href: "page-deadfirgenerationprocedure-raw.html", keywords: "deadfirgenerationprocedure [raw] dead fir generation procedure" },
    { title: "DetermineRandFirProcedure [raw]", href: "page-determinerandfirprocedure-raw.html", keywords: "determinerandfirprocedure [raw] determine rand fir procedure" },
    { title: "EchowoodGrowProcedure [raw]", href: "page-echowoodgrowprocedure-raw.html", keywords: "echowoodgrowprocedure [raw] echowood grow procedure" },
    { title: "EntityAggroHandlerProcedure [raw]", href: "page-entityaggrohandlerprocedure-raw.html", keywords: "entityaggrohandlerprocedure [raw] entity aggro handler procedure" },
    { title: "EntityShockProcedure [raw]", href: "page-entityshockprocedure-raw.html", keywords: "entityshockprocedure [raw] entity shock procedure" },
    { title: "FarmlandDegradeProcedure [raw]", href: "page-farmlanddegradeprocedure-raw.html", keywords: "farmlanddegradeprocedure [raw] farmland degrade procedure" },
    { title: "FarmlandTrampleCustomProcedure [raw]", href: "page-farmlandtramplecustomprocedure-raw.html", keywords: "farmlandtramplecustomprocedure [raw] farmland trample custom procedure" },
    { title: "FirGenerationProcedure [raw]", href: "page-firgenerationprocedure-raw.html", keywords: "firgenerationprocedure [raw] fir generation procedure" },
    { title: "FirSnagGenerationProcedure [raw]", href: "page-firsnaggenerationprocedure-raw.html", keywords: "firsnaggenerationprocedure [raw] fir snag generation procedure" },
    { title: "GlowrootGenerationProcedure [raw]", href: "page-glowrootgenerationprocedure-raw.html", keywords: "glowrootgenerationprocedure [raw] glowroot generation procedure" },
    { title: "GlowrootHavestProcedure [raw]", href: "page-glowroothavestprocedure-raw.html", keywords: "glowroothavestprocedure [raw] glowroot havest procedure" },
    { title: "GlowrootTuberGrowProcedure [raw]", href: "page-glowroottubergrowprocedure-raw.html", keywords: "glowroottubergrowprocedure [raw] glowroot tuber grow procedure" },
    { title: "GlowrootTuberPlantProcedure [raw]", href: "page-glowroottuberplantprocedure-raw.html", keywords: "glowroottuberplantprocedure [raw] glowroot tuber plant procedure" },
    { title: "HoeTillNewOverrideProcedure [raw]", href: "page-hoetillnewoverrideprocedure-raw.html", keywords: "hoetillnewoverrideprocedure [raw] hoe till new override procedure" },
    { title: "IsReinforcedProcedure [raw]", href: "page-isreinforcedprocedure-raw.html", keywords: "isreinforcedprocedure [raw] is reinforced procedure" },
    { title: "OasisSpawnProcedure [raw]", href: "page-oasisspawnprocedure-raw.html", keywords: "oasisspawnprocedure [raw] oasis spawn procedure" },
    { title: "OnCropMinedProcedureProcedure [raw]", href: "page-oncropminedprocedureprocedure-raw.html", keywords: "oncropminedprocedureprocedure [raw] on crop mined procedure procedure" },
    { title: "OpenFletchingTableGUIProcedure [raw]", href: "page-openfletchingtableguiprocedure-raw.html", keywords: "openfletchingtableguiprocedure [raw] open fletching table gui procedure" },
    { title: "OverrideFarmlandVanillaProcedure [raw]", href: "page-overridefarmlandvanillaprocedure-raw.html", keywords: "overridefarmlandvanillaprocedure [raw] override farmland vanilla procedure" },
    { title: "PalmGrowProcedure [raw]", href: "page-palmgrowprocedure-raw.html", keywords: "palmgrowprocedure [raw] palm grow procedure" },
    { title: "PlantCoconutProcedure [raw]", href: "page-plantcoconutprocedure-raw.html", keywords: "plantcoconutprocedure [raw] plant coconut procedure" },
    { title: "PoorFarmlandFertilizeProcedure [raw]", href: "page-poorfarmlandfertilizeprocedure-raw.html", keywords: "poorfarmlandfertilizeprocedure [raw] poor farmland fertilize procedure" },
    { title: "PoorFarmlandPropertiesProcedure [raw]", href: "page-poorfarmlandpropertiesprocedure-raw.html", keywords: "poorfarmlandpropertiesprocedure [raw] poor farmland properties procedure" },
    { title: "RecoveryPearlFetchProcedure [raw]", href: "page-recoverypearlfetchprocedure-raw.html", keywords: "recoverypearlfetchprocedure [raw] recovery pearl fetch procedure" },
    { title: "ShrinkFletchingTableIngredientsProcedure [raw]", href: "page-shrinkfletchingtableingredientsprocedure-raw.html", keywords: "shrinkfletchingtableingredientsprocedure [raw] shrink fletching table ingredients procedure" },
    { title: "SmiteHandlerProcedure [raw]", href: "page-smitehandlerprocedure-raw.html", keywords: "smitehandlerprocedure [raw] smite handler procedure" },
    { title: "SpawnEchowoodTreeProcedure [raw]", href: "page-spawnechowoodtreeprocedure-raw.html", keywords: "spawnechowoodtreeprocedure [raw] spawn echowood tree procedure" },
    { title: "SpawnPalmTreeProcedureProcedure [raw]", href: "page-spawnpalmtreeprocedureprocedure-raw.html", keywords: "spawnpalmtreeprocedureprocedure [raw] spawn palm tree procedure procedure" },
    { title: "SulfurFertilizeFarmlandProcedure [raw]", href: "page-sulfurfertilizefarmlandprocedure-raw.html", keywords: "sulfurfertilizefarmlandprocedure [raw] sulfur fertilize farmland procedure" },
    { title: "SulfurParticulateProcedure [raw]", href: "page-sulfurparticulateprocedure-raw.html", keywords: "sulfurparticulateprocedure [raw] sulfur particulate procedure" },
    { title: "TallFireDamageProcedure [raw]", href: "page-tallfiredamageprocedure-raw.html", keywords: "tallfiredamageprocedure [raw] tall fire damage procedure" },
    { title: "TallFireExtinguishProcedure [raw]", href: "page-tallfireextinguishprocedure-raw.html", keywords: "tallfireextinguishprocedure [raw] tall fire extinguish procedure" },
    { title: "TallFireIgniteHandlerProcedure [raw]", href: "page-tallfireignitehandlerprocedure-raw.html", keywords: "tallfireignitehandlerprocedure [raw] tall fire ignite handler procedure" },
    { title: "TallFireNaturalIgniterProcedure [raw]", href: "page-tallfirenaturaligniterprocedure-raw.html", keywords: "tallfirenaturaligniterprocedure [raw] tall fire natural igniter procedure" },
    { title: "TallFireParticleEmitterProcedure [raw]", href: "page-tallfireparticleemitterprocedure-raw.html", keywords: "tallfireparticleemitterprocedure [raw] tall fire particle emitter procedure" },
    { title: "TallFireTickingProcedure [raw]", href: "page-tallfiretickingprocedure-raw.html", keywords: "tallfiretickingprocedure [raw] tall fire ticking procedure" },
    { title: "TrampleFertileFarmlandProcedure [raw]", href: "page-tramplefertilefarmlandprocedure-raw.html", keywords: "tramplefertilefarmlandprocedure [raw] trample fertile farmland procedure" },
    { title: "TriggerEntityHitProcedure [raw]", href: "page-triggerentityhitprocedure-raw.html", keywords: "triggerentityhitprocedure [raw] trigger entity hit procedure" },
    { title: "VoidTearHissProcedure [raw]", href: "page-voidtearhissprocedure-raw.html", keywords: "voidtearhissprocedure [raw] void tear hiss procedure" },
    { title: "VoidTearsDamageApplyProcedure [raw]", href: "page-voidtearsdamageapplyprocedure-raw.html", keywords: "voidtearsdamageapplyprocedure [raw] void tears damage apply procedure" },
    { title: "Ocean Monument [technical]", href: "page-ocean-monument-technical.html", keywords: "ocean monument [technical] technical code implementation" },
    { title: "P2 Piston Puzzle [technical]", href: "page-p2-piston-puzzle-technical.html", keywords: "p2 piston puzzle [technical] technical code implementation" },
    { title: "Prismatic Sensor [technical]", href: "page-prismatic-sensor-technical.html", keywords: "prismatic sensor [technical] technical code implementation" },
    { title: "Prismatic Vault [technical]", href: "page-prismatic-vault-technical.html", keywords: "prismatic vault [technical] technical code implementation" },
    { title: "Ancient Prismarine [technical]", href: "page-ancient-prismarine-technical.html", keywords: "ancient prismarine [technical] technical code implementation" },
    { title: "ComScript [technical]", href: "page-comscript-technical.html", keywords: "comscript [technical] technical code implementation" },
    { title: "Scripter [technical]", href: "page-scripter-technical.html", keywords: "scripter [technical] technical code implementation" },
    { title: "The Void [technical]", href: "page-the-void-technical.html", keywords: "the void [technical] technical code implementation" },
    { title: "Voidstone [technical]", href: "page-voidstone-technical.html", keywords: "voidstone [technical] technical code implementation" },
    { title: "Void Tears [technical]", href: "page-void-tears-technical.html", keywords: "void tears [technical] technical code implementation" },
    { title: "Voidstone Peaks [technical]", href: "page-voidstone-peaks-technical.html", keywords: "voidstone peaks [technical] technical code implementation" },
    { title: "Abyssal Plains [technical]", href: "page-abyssal-plains-technical.html", keywords: "abyssal plains [technical] technical code implementation" },
    { title: "Crystal Hollows [technical]", href: "page-crystal-hollows-technical.html", keywords: "crystal hollows [technical] technical code implementation" },
    { title: "Crystalline Calcite [technical]", href: "page-crystalline-calcite-technical.html", keywords: "crystalline calcite [technical] technical code implementation" },
    { title: "Crystals [technical]", href: "page-crystals-technical.html", keywords: "crystals [technical] technical code implementation" },
    { title: "Ocean Abyss [technical]", href: "page-ocean-abyss-technical.html", keywords: "ocean abyss [technical] technical code implementation" },
    { title: "Alpine Meadowlands [technical]", href: "page-alpine-meadowlands-technical.html", keywords: "alpine meadowlands [technical] technical code implementation" },
    { title: "Arrow Modifications [technical]", href: "page-arrow-modifications-technical.html", keywords: "arrow modifications [technical] technical code implementation" },
    { title: "Enchantments [technical]", href: "page-enchantments-technical.html", keywords: "enchantments [technical] technical code implementation" },
    { title: "Ores And Minerals [technical]", href: "page-ores-and-minerals-technical.html", keywords: "ores and minerals [technical] technical code implementation" },
    { title: "Garnet Nodule [technical]", href: "page-garnet-nodule-technical.html", keywords: "garnet nodule [technical] technical code implementation" },
    { title: "Creative Mode Inventory [technical]", href: "page-creative-mode-inventory-technical.html", keywords: "creative mode inventory [technical] technical code implementation" },
    { title: "Ambience (Compiled) [technical]", href: "page-ambience-compiled-technical.html", keywords: "ambience (compiled) [technical] technical code implementation" },
    { title: "Potions [technical]", href: "page-potions-technical.html", keywords: "potions [technical] technical code implementation" },
    { title: "Chiseled Cauldrons [technical]", href: "page-chiseled-cauldrons-technical.html", keywords: "chiseled cauldrons [technical] technical code implementation" },
    { title: "Spells For Chiseled Cauldrons [technical]", href: "page-spells-for-chiseled-cauldrons-technical.html", keywords: "spells for chiseled cauldrons [technical] technical code implementation" },
    { title: "Villagers And Wandering Traders [technical]", href: "page-villagers-and-wandering-traders-technical.html", keywords: "villagers and wandering traders [technical] technical code implementation" },
    { title: "Realism Mode [technical]", href: "page-realism-mode-technical.html", keywords: "realism mode [technical] technical code implementation" },
    { title: "Other Features [technical]", href: "page-other-features-technical.html", keywords: "other features [technical] technical code implementation" },
    { title: "Pre-Installed Resource Packs [technical]", href: "page-pre-installed-resource-packs-technical.html", keywords: "pre-installed resource packs [technical] technical code implementation" },
    { title: "Clover Glades [technical]", href: "page-clover-glades-technical.html", keywords: "clover glades [technical] technical code implementation" },
    { title: "Desert [technical]", href: "page-desert-technical.html", keywords: "desert [technical] technical code implementation" },
    { title: "Forests [technical]", href: "page-forests-technical.html", keywords: "forests [technical] technical code implementation" },
    { title: "Montane Jungles [technical]", href: "page-montane-jungles-technical.html", keywords: "montane jungles [technical] technical code implementation" },
    { title: "Oases [technical]", href: "page-oases-technical.html", keywords: "oases [technical] technical code implementation" },
    { title: "Outer End Islands [technical]", href: "page-outer-end-islands-technical.html", keywords: "outer end islands [technical] technical code implementation" },
    { title: "Rocky Beaches [technical]", href: "page-rocky-beaches-technical.html", keywords: "rocky beaches [technical] technical code implementation" },
    { title: "Savanna [technical]", href: "page-savanna-technical.html", keywords: "savanna [technical] technical code implementation" },
    { title: "Terrain Generation [technical]", href: "page-terrain-generation-technical.html", keywords: "terrain generation [technical] technical code implementation" },
    { title: "Waypoints [technical]", href: "page-waypoints-technical.html", keywords: "waypoints [technical] technical code implementation" },
    { title: "ComScript [v1.1] prerelease notes", href: "page-comscript-v1-1-prerelease-notes.html", keywords: "comscript [v1.1] prerelease notes" },
    { title: "DEVELOPER CONTRACT", href: "page-developer-contract.html", keywords: "developer contract" },
    { title: "[draft] Parabola Mode Mobs", href: "page-draft-parabola-mode-mobs.html", keywords: "parabola mode mobs eric aadi caleb solar god lunar render rend dragon sai zafar liver" },
    { title: "Sawmill", href: "page-draft-sawmill.html", keywords: "sawmill" },
    { title: "ComScript: Terminal commands", href: "page-comscript-terminal-commands.html", keywords: "comscript: terminal commands" },
    { title: "SITE UPDATE: Comments now take less time to sync with others, allowing real-time", href: "news-eric-site-update-comments-now-take-less-time-to-sync-with-others-allowing-real-time.html", keywords: "site update: comments now take less time to sync with others allowing real-time" },
    { title: "Standardized grammar conventions for wiki pages", href: "page-standardized-grammar-conventions-for-wiki-pages.html", keywords: "standardized grammar conventions for wiki pages" },
    { title: "Abandoned Belltower [technical]", href: "page-abandoned-belltower-technical.html", keywords: "abandoned belltower [technical] technical" },
    { title: "Cavalier Hives [technical]", href: "page-cavalier-hives-technical.html", keywords: "cavalier hives [technical] technical" },
    { title: "Ash [technical]", href: "page-ash-technical.html", keywords: "ash [technical] technical" },
    { title: "Burn Morels [technical]", href: "page-burn-morels-technical.html", keywords: "burn morels [technical] technical" },
    { title: "Cavalier Mud [technical]", href: "page-cavalier-mud-technical.html", keywords: "cavalier mud [technical] technical" },
    { title: "Corrupted Angel [technical]", href: "page-corrupted-angel-technical.html", keywords: "corrupted angel [technical] technical" },
    { title: "Covenant Of Witches [technical]", href: "page-covenant-of-witches-technical.html", keywords: "covenant of witches [technical] technical" },
    { title: "Dappled Forests [technical]", href: "page-dappled-forests-technical.html", keywords: "dappled forests [technical] technical" },
    { title: "Deceiver's Trap [technical]", href: "page-deceivers-trap-technical.html", keywords: "deceiver's trap [technical] technical" },
    { title: "Dechite Ore [technical]", href: "page-dechite-ore-technical.html", keywords: "dechite ore [technical] technical" },
    { title: "Dendrite Blocks [technical]", href: "page-dendrite-blocks-technical.html", keywords: "dendrite blocks [technical] technical" },
    { title: "Sawmill [technical]", href: "page-sawmill-technical.html", keywords: "sawmill [technical] technical" },
    { title: "Echo Shrine [technical]", href: "page-echo-shrine-technical.html", keywords: "echo shrine [technical] technical" },
    { title: "Echo Squid [technical]", href: "page-echo-squid-technical.html", keywords: "echo squid [technical] technical" },
    { title: "Eye of Render [technical]", href: "page-eye-of-render-technical.html", keywords: "eye of render [technical] technical" },
    { title: "Ice Staff [technical]", href: "page-ice-staff-technical.html", keywords: "ice staff [technical] technical" },
    { title: "Ice Temple [technical]", href: "page-ice-temple-technical.html", keywords: "ice temple [technical] technical" },
    { title: "Inferno Wastelands [technical]", href: "page-inferno-wastelands-technical.html", keywords: "inferno wastelands [technical] technical" },
    { title: "Jungle Orchid [technical]", href: "page-jungle-orchid-technical.html", keywords: "jungle orchid [technical] technical" },
    { title: "Lapis Golem [technical]", href: "page-lapis-golem-technical.html", keywords: "lapis golem [technical] technical" },
    { title: "Malnourished [technical]", href: "page-malnourished-technical.html", keywords: "malnourished [technical] technical" },
    { title: "Mancer [technical]", href: "page-mancer-technical.html", keywords: "mancer [technical] technical" },
    { title: "Mother Depth Worm [technical]", href: "page-mother-depth-worm-technical.html", keywords: "mother depth worm [technical] technical" },
    { title: "Naturalist [technical]", href: "page-naturalist-technical.html", keywords: "naturalist [technical] technical" },
    { title: "Phoenix [technical]", href: "page-phoenix-technical.html", keywords: "phoenix [technical] technical" },
    { title: "Phoenix Eggs [technical]", href: "page-phoenix-eggs-technical.html", keywords: "phoenix eggs [technical] technical" },
    { title: "Phoenix Nest [technical]", href: "page-phoenix-nest-technical.html", keywords: "phoenix nest [technical] technical" },
    { title: "Pistol Plant [technical]", href: "page-pistol-plant-technical.html", keywords: "pistol plant [technical] technical" },
    { title: "Rock Lichen [technical]", href: "page-rock-lichen-technical.html", keywords: "rock lichen [technical] technical" },
    { title: "Shade [technical]", href: "page-shade-technical.html", keywords: "shade [technical] technical" },
    { title: "Snatcher Grappling Hook [technical]", href: "page-snatcher-grappling-hook-technical.html", keywords: "snatcher grappling hook [technical] technical" },
    { title: "Snatchling Cloak [technical]", href: "page-snatchling-cloak-technical.html", keywords: "snatchling cloak [technical] technical" },
    { title: "Snatchling [technical]", href: "page-snatchling-technical.html", keywords: "snatchling [technical] technical" },
    { title: "Snatcher [technical]", href: "page-snatcher-technical.html", keywords: "snatcher [technical] technical" },
    { title: "Snowy Glade [technical]", href: "page-snowy-glade-technical.html", keywords: "snowy glade [technical] technical" },
    { title: "Spectral Scales [technical]", href: "page-spectral-scales-technical.html", keywords: "spectral scales [technical] technical" },
    { title: "Sulfur Caves [technical]", href: "page-sulfur-caves-technical.html", keywords: "sulfur caves [technical] technical" },
    { title: "Temple of Gods [technical]", href: "page-temple-of-gods-technical.html", keywords: "temple of gods [technical] technical" },
    { title: "Void Carp [technical]", href: "page-void-carp-technical.html", keywords: "void carp [technical] technical" },
    { title: "Voidal Abandoned Camp [technical]", href: "page-voidal-abandoned-camp-technical.html", keywords: "voidal abandoned camp [technical] technical" },
    { title: "Abyss [technical]", href: "page-abyss-technical.html", keywords: "abyss [technical] technical" },
    { title: "Voidal Shroud [technical]", href: "page-voidal-shroud-technical.html", keywords: "voidal shroud [technical] technical" },
    { title: "Eric [technical]", href: "page-eric-technical.html", keywords: "eric [technical] technical" },
    { title: "Water Swiftness [technical]", href: "page-water-swiftness-technical.html", keywords: "water swiftness [technical] technical" },
    { title: "Mycquests [technical]", href: "page-mycquests-technical.html", keywords: "mycquests [technical] technical" },
    { title: "Stick Figure", href: "page-stick-figure.html", keywords: "stick figure" },
    { title: "This Site No Longer Syncs to Strawberry MC Wiki", href: "news-eric-this-site-no-longer-syncs-to-strawberry-mc-wiki.html", keywords: "this site no longer syncs to strawberry mc wiki" },
    { title: "Full guide to coding (Neoforge, MCreator, VSCode)", href: "page-full-guide-to-coding-neoforge-mcreator-vscode.html", keywords: "full guide to coding ( neoforge mcreator vscode )" },
    { title: "[informal] caleb quit. sad :( sai must be bashed", href: "news-aadi-a-informal-caleb-quit-sad-sai-must-be-bashed.html", keywords: "[informal] caleb quit. sad :( sai must be bashed issue civil war bashsai offense" },
    { title: "Education+ (included with strawberrymc bedrock and edu)", href: "page-education-included-with-strawberrymc-bedrock-and-edu.html", keywords: "education+ (included with strawberrymc bedrock and edu) education minecraft add-ons mods" },
    { title: "Mushroom Distribution Thread", href: "news-alex-mushroom-distribution-thread.html", keywords: "mushroom distribution thread" },
    { title: "ALEX IS DELETING RANDOM STUFFY STUFF", href: "news-sai-alex-is-deleting-random-stuffy-stuff.html", keywords: "alex is deleting random stuffy stuff" },
    { title: "Happy News", href: "news-rishaan-happy-news.html", keywords: "happy news" },
    { title: "STOP POSTING RANDOM ****", href: "news-eric-stop-posting-random.html", keywords: "stop posting random ****" },
    { title: "ALEX IS IN CANADA WHERE HE IS CRISPING AWAY", href: "news-sai-alex-is-in-canada-where-he-is-crisping-away.html", keywords: "alex is in canada where he crisping away" },
    { title: "Si is too Kirsp", href: "news-ansh-the-chunkchu-si-is-too-kirsp.html", keywords: "si is krisp" },
    { title: "Alex is not Krisppp", href: "news-ansh-the-chunkchu-alex-is-not-krisppp.html", keywords: "alex is not krisppp" },
    { title: "Viaan Is gone Dec 4th", href: "news-unknown-person-123-draft-viaan-is-gone-dec-4th.html", keywords: "viaan is gone wedding" },
    { title: "Hi Rishaan", href: "news-ansh-the-chunkchu-hi-rishaan.html", keywords: "hi rishaan" },
    { title: "MUSHROOM Sighting", href: "news-ansh-the-chunkchu-mushroom-sighting.html", keywords: "mushroom sighting" },
    { title: "NO MORE RULES AADI", href: "news-eric-no-more-rules-aadi.html", keywords: "no more rules aadi" },
    { title: "Can I be Peace maker", href: "news-ansh-the-chunkchu-can-i-be-peace-maker.html", keywords: "can i be peace maker" },
    { title: "People are making too many news articles", href: "news-anonymoose-people-are-making-too-many-news-articles.html", keywords: "people are making too many news articles" },
    { title: "Blank page", href: "page-z.html", keywords: "mojang" },
    { title: "I will not change my name", href: "news-unknown-person-123-draft-i-will-not-change-my-name.html", keywords: "i will not change my name" },
    { title: "RIOT TIME", href: "news-sai-riot-time.html", keywords: "riot time" },
    { title: "RIOT II", href: "news-sai-riot-ii.html", keywords: "riot ii" },
    { title: "RIOT ३", href: "news-eric-the-foots-riot.html", keywords: "riot ३" },
    { title: "Cut Down On Ideas", href: "news-rishaan-cut-down-on-ideas.html", keywords: "cut down on ideas" },
    { title: "Transcribed conversation: 12/3/2026", href: "doc-transcribed-conversation-12-3-2026.html", keywords: "transcribed conversation: 12/3/2026" },
    { title: "Transcribed debate: About the spectral", href: "doc-transcribed-debate-about-the-spectral.html", keywords: "transcribed debate: about the spectral" },
    { title: "Possible End Dimension Remake INFO [draft]", href: "doc-possible-end-dimension-remake-info.html", keywords: "possible end dimension remake info" },
    { title: "You have been redirected to a wiki page that does not exist yet.", href: "page-none.html", keywords: "//none" },
    { title: "Massacre of 12/11/2026", href: "doc-massacre-of-12-11-2026.html", keywords: "massacre of 12/11/2026" },
    { title: "BREAKING NEWS ERIC DIDN'T COME TO SCHOOL!!!!!!!!!!", href: "news-sai-breaking-news-eric-didnt-come-to-school.html", keywords: "breaking news eric didn't come to school!!!!!!!!!!" },
    { title: "ALERT OLIVER THE CRISPER HAS JOIN THE MOD PLEASE PROCEED TO KICK HIM", href: "news-sai-alert-oliver-the-crisper-has-join-the-mod-please-proceed-to-kick-him.html", keywords: "alert oliver the crisper has join mod please proceed to kick him" },
    { title: "THE RED VELVET COOKIE", href: "news-eric-the-red-velvet-cookie.html", keywords: "the red velvet cookie" },
    { title: "who are these people?", href: "news-rishaan-who-are-these-people.html", keywords: "who are these people?" },
    { title: "ਮੁੰਡਿਆਂ ਤੋਂ ਬਚ1ਕੇ ਰਹੀਂ ਨੀ ਤੂੰ ਹੁਣੇ ਹੁਣੇ ਹੋਈ ਮੁਟਿਆਰ ਮੁੰਡਿਆਂ ਤੋਂ ਬਚ ਕੇ ਰਹੀਂ ਨੀ ਤੂੰ", href: "news-eric-1.html", keywords: "ਮੁੰਡਿਆਂ ਤੋਂ ਬਚ1ਕੇ ਰਹੀਂ ਨੀ ਤੂੰ ਹੁਣੇ ਹੋਈ ਮੁਟਿਆਰ ਬਚ ਕੇ" },
    { title: "SAI HAS TYPE 2 DIABETES FROM RED VELVET COOKIE 🥳🙌🥳🙌🎂🎇🍾", href: "news-eric-sai-has-type-2-diabetes-from-red-velvet-cookie.html", keywords: "sai has type 2 diabetes from red velvet cookie 🥳🙌🥳🙌🎂🎇🍾" },
    { title: "Request for summary", href: "news-aadi-request-for-summary.html", keywords: "request for summary aadi" },
    { title: "Summary for aadi", href: "news-eric-summary-for-aadi.html", keywords: "summary for aadi" },
];

// Pages created with the "New page" button in this browser (wiki-editor.js) are searchable here right away.
try {
    const path = decodeURIComponent(location.pathname);
    const localPages = JSON.parse(localStorage.getItem(`strawberry-wiki-local-pages:${path.slice(0, path.lastIndexOf("/") + 1)}`) || "[]");
    for (const page of Array.isArray(localPages) ? localPages : []) {
        if (
            page &&
            typeof page.title === "string" &&
            typeof page.href === "string" &&
            /^(?:new-page\.html\?[\w=&%.+-]*|(?:page|news)-[\w.-]+\.html)$/.test(page.href) &&
            !pages.some((existing) => existing.href === page.href || existing.href === page.file)
        ) {
            pages.push({ title: page.title, href: page.href, keywords: typeof page.keywords === "string" ? page.keywords : "" });
        }
    }
} catch {
    // Search still works with just the built-in page list.
}

const form = document.querySelector(".site-search");
const input = document.querySelector("#site-search-input");
const suggestions = document.querySelector("#search-suggestions");
const status = document.querySelector("#search-status");
const randomPageButton = document.querySelector("#random-page-button");

// Everything searchable, as { kind, title, href, keywords }. Wiki pages come from the list above; people, ideas,
// threads, bugs and documents are read from the wiki's data files the first time someone searches.
// Results show as "Kind | Name", and typing "User | eri" (or "user: eri") searches only that kind.
const kinds = {
    page: { label: "Page", plural: "pages", order: 0 },
    news: { label: "News", plural: "news", order: 1 },
    doc: { label: "Doc", plural: "docs", order: 1 },
    user: { label: "User", plural: "users", order: 2 },
    idea: { label: "Idea", plural: "ideas", order: 3 },
    thread: { label: "Thread", plural: "threads", order: 4 },
    debate: { label: "Debate", plural: "debates", order: 4 },
    bug: { label: "Bug", plural: "bugs", order: 5 },
    section: { label: "Section", plural: "sections", order: 6 },
    document: { label: "Document", plural: "documents", order: 7 }
};
const maxShown = 12;

const items = pages.map((page) => ({
    ...page,
    kind: /^news-/.test(page.href) ? "news" : /^doc-/.test(page.href) ? "doc" : /#/.test(page.href) ? "section" : "page"
}));

let extrasLoading = null;
function loadExtras() {
    if (extrasLoading) return extrasLoading;
    const json = (file) => fetch(file, { cache: "no-cache" }).then((response) => response.ok ? response.json() : {}).catch(() => ({}));
    extrasLoading = Promise.all([json("accounts.json"), json("ideas.json"), json("discussions.json"), json("bugs.json")]).then(([accounts, ideas, discussions, bugs]) => {
        for (const account of Object.values(accounts.accounts || {})) {
            if (account?.name) items.push({ kind: "user", title: account.name, href: `profile.html?${new URLSearchParams({ u: account.name })}`, keywords: account.role || "" });
        }
        for (const idea of ideas.ideas || []) {
            if (!idea?.title) continue;
            items.push({
                kind: "idea",
                title: idea.title,
                href: `${idea.archived ? "archives.html" : "ideas.html"}#${encodeURIComponent(idea.id)}`,
                keywords: [idea.author, ...(idea.formerTitles || [])].filter(Boolean).join(" ")
            });
        }
        for (const discussion of discussions.discussions || []) {
            if (!discussion?.title) continue;
            items.push({
                kind: discussion.kind === "debate" ? "debate" : "thread",
                title: discussion.title,
                href: `${discussion.archived ? "archives.html" : "discussions.html"}#${encodeURIComponent(discussion.id)}`,
                keywords: [discussion.author, discussion.participants].filter(Boolean).join(" ")
            });
        }
        for (const bug of bugs.bugs || []) {
            if (!bug?.title) continue;
            items.push({ kind: "bug", title: `#${bug.number} ${bug.title}`, href: `bugs.html#${encodeURIComponent(bug.id)}`, keywords: [bug.reporter, bug.area, bug.status].filter(Boolean).join(" ") });
        }
        items.push(
            { kind: "document", title: "Strawberry MC Wiki (PDF)", href: "Strawberry%20minecraft%20wiki%20(1).pdf", keywords: "pdf document" },
            { kind: "document", title: "MC Controversy Resolver (PDF)", href: "mc-controversy-resolver.pdf", keywords: "pdf document" }
        );
    });
    return extrasLoading;
}

// "User | eric", "users: eric" or "bug|clover" -> only that kind, searching the rest
function readQuery(query) {
    const match = query.match(/^\s*([a-z ]+?)\s*[|:]\s*(.*)$/i);
    if (match) {
        const wanted = match[1].trim().toLowerCase();
        const kind = Object.keys(kinds).find((key) => kinds[key].label.toLowerCase() === wanted || kinds[key].plural === wanted);
        if (kind) return { kind, text: match[2] };
    }
    return { kind: null, text: query };
}

function findMatches(query) {
    const { kind, text } = readQuery(query);
    const phrase = text.trim().toLowerCase();
    const terms = phrase.split(/\s+/).filter(Boolean);
    if (!terms.length && !kind) {
        return [];
    }
    const sameKind = (item) => !kind || item.kind === kind || (kind === "thread" && item.kind === "debate");
    return items
        .filter((item) => sameKind(item) && terms.every((term) => `${item.title} ${item.keywords}`.toLowerCase().includes(term)))
        .map((item) => {
            const title = item.title.toLowerCase();
            // Best first: the exact name, then names that start with it, then names that contain every word
            const score = !terms.length ? 3 : title === phrase ? 0 : title.startsWith(phrase) ? 1 : terms.every((term) => title.includes(term)) ? 2 : 3;
            return { item, score };
        })
        .sort((a, b) => a.score - b.score || kinds[a.item.kind].order - kinds[b.item.kind].order || a.item.title.length - b.item.title.length)
        .map(({ item }) => item);
}

function renderSuggestions() {
    const matches = findMatches(input.value);
    suggestions.replaceChildren();

    for (const match of matches.slice(0, maxShown)) {
        const item = document.createElement("li");
        const link = document.createElement("a");
        link.href = match.href;
        const kind = document.createElement("span");
        kind.className = `search-kind search-kind-${match.kind}`;
        kind.textContent = kinds[match.kind].label;
        const separator = document.createElement("span");
        separator.className = "search-kind-separator";
        separator.textContent = " | ";
        link.append(kind, separator, match.title);
        link.setAttribute("aria-label", `${kinds[match.kind].label}: ${match.title}`);
        item.append(link);
        suggestions.append(item);
    }
    if (matches.length > maxShown) {
        const more = document.createElement("li");
        more.className = "search-more";
        more.textContent = `${matches.length - maxShown} more. Type more of the name, or start with "User |", "Idea |", "Bug |"…`;
        suggestions.append(more);
    }

    suggestions.hidden = matches.length === 0;
    status.textContent = input.value.trim() && matches.length === 0
        ? "Nothing matches that."
        : "";
}

input.addEventListener("focus", () => {
    loadExtras();
});
input.addEventListener("input", () => {
    renderSuggestions();
    // People, ideas and threads arrive a moment later the first time
    loadExtras().then(() => {
        if (document.activeElement === input || !suggestions.hidden) renderSuggestions();
    });
});

input.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
        suggestions.hidden = true;
        status.textContent = "";
    } else if (event.key === "ArrowDown" && !suggestions.hidden) {
        event.preventDefault();
        suggestions.querySelector("a")?.focus();
    }
});

// Arrow keys move through the suggestions; Escape goes back to the search box.
suggestions.addEventListener("keydown", (event) => {
    const links = [...suggestions.querySelectorAll("a")];
    const index = links.indexOf(document.activeElement);
    if (event.key === "ArrowDown") {
        event.preventDefault();
        links[Math.min(index + 1, links.length - 1)]?.focus();
    } else if (event.key === "ArrowUp") {
        event.preventDefault();
        (index <= 0 ? input : links[index - 1]).focus();
    } else if (event.key === "Escape") {
        suggestions.hidden = true;
        input.focus();
    }
});

// Hide the suggestions when clicking somewhere else on the page.
document.addEventListener("click", (event) => {
    if (!form.contains(event.target)) {
        suggestions.hidden = true;
    }
});

// Press "/" anywhere (outside a text field) to jump to the search box.
document.addEventListener("keydown", (event) => {
    const target = event.target;
    if (event.key === "/" && !event.ctrlKey && !event.metaKey &&
        !target.closest("input, textarea, select, [contenteditable='true']")) {
        event.preventDefault();
        input.focus();
    }
});

form.addEventListener("submit", async (event) => {
    event.preventDefault();
    await loadExtras();
    const match = findMatches(input.value)[0];

    if (match) {
        window.location.href = match.href;
    } else {
        renderSuggestions();
    }
});

randomPageButton?.addEventListener("click", () => {
    const articlePages = pages.filter((page) => page.href.startsWith("page-"));
    const randomPage = articlePages[Math.floor(Math.random() * articlePages.length)];
    window.location.href = randomPage.href;
});
