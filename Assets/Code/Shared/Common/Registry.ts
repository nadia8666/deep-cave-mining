import { Airship } from "@Easy/Core/Shared/Airship"
import { DataTemplate } from "../Core/Data"

class UpgradeDefinition {
    public Properties: unknown[]
    constructor(Name: string, Path: string, Resource: keyof DataTemplate["Resources"], CostCalc: (Level: number) => number, LevelCalc: (Level: number) => number) {
        this.Properties = [Name, Path, CostCalc, Resource, LevelCalc]
    }
}

class ItemDefinition {
    public Properties: unknown[]
    constructor(Name: string, Cost: number, Resource: keyof DataTemplate["Resources"], Amount: number) {
        this.Properties = [Name, Cost, Resource, Amount]
    }
}

class InternalRegistry {
    public ToolMap = {
        Pickaxe: new Array<string>(),

        Placable: new Array<string>(),
    }

    public Items = {
        // Tools
        DefaultPickaxe: this.CreateItem("Pickaxe1", "Pickaxe", { Text: "Weak Pickaxe" }),

        // Items
        GroundLantern: this.CreateItem("GroundLantern", "Placable", { Text: "Lantern" }),
        Dynamite: this.CreateItem("Dynamite", "Placable", { Text: "Stick of Dynamite" }),
        LadderStrut: this.CreateItem("LadderStrut", "Placable", { Text: "Ladder Supports" }),
        WoodStrut: this.CreateItem("WoodStrut", "Placable", { Text: "Wooden Supports" }),
        StrongStrut: this.CreateItem("StrongStrut", "Placable", { Text: "Reinforced Supports" }),
    }

    public Upgrades = [
        new UpgradeDefinition("Speed", "Upgrades/Pickaxe/Speed", "Copper", (Level: number) => { return Level < 4 ? math.ceil(((Level / 2) ** 3) ** 2.25 / 1.5) + 1 : -1 }, (Level: number) => { return Level < 4 ? Level + .25 : 4 }),
        new UpgradeDefinition("Range", "Upgrades/Pickaxe/Range", "Iron", (Level: number) => { return math.ceil((Level / 3) ** 2) }, (Level: number) => { return Level + math.ceil(math.sqrt(Level ** 2) / 15) }),
        new UpgradeDefinition("Vein Miner", "Upgrades/Pickaxe/VeinSize", "Platinum", (Level: number) => { return Level < 2 ? math.ceil((Level + 2.25) ** 3) : -1 }, (Level: number) => { return Level + 1 }),
        new UpgradeDefinition("Ore Value", "Upgrades/Pickaxe/OreValue", "Gold", (Level: number) => { return math.ceil((Level === 1 ? 1.65 : Level) ** 5) }, (Level: number) => { return Level + 1 }),
        new UpgradeDefinition("Flashlight", "Upgrades/Player/Flashlight", "Zinc", (Level: number) => { return Level < 3 ? math.ceil((Level + 1) ** 3) : -1 }, (Level: number) => { return Level < 3 ? Level + 1 : 3 }),
        new UpgradeDefinition("Flashlight Radius", "Upgrades/Player/FlashlightRadius", "Tungsten", (Level: number) => { return Level < 3 ? math.ceil((Level + 1.5) ** 2) : -1 }, (Level: number) => { return Level < 3 ? Level + 1 : 3 }),
        new UpgradeDefinition("Pickaxe Strength", "Upgrades/Pickaxe/VoxelDamage", "Tin", (Level: number) => { return Level < 3 ? math.ceil((Level * 2)^1.25) : -1 }, (Level: number) => { return Level < 3 ? Level + 1 : 3 }),
    ]

    public ShopItems = [
        new ItemDefinition("GroundLantern", 5, "Lead", 1),
        new ItemDefinition("Dynamite", 8, "Iron", 1),
        new ItemDefinition("LadderStrut", 4, "Lead", 1),
        new ItemDefinition("WoodStrut", 4, "Zinc", 1),
        new ItemDefinition("StrongStrut", 6, "Tungsten", 1),
    ]

    public Defaults = {}

    public CreateItem(ID: string, Class: keyof InternalRegistry["ToolMap"], Config: { Text: string }) {
        Airship.Inventory.RegisterItem(ID, {
            displayName: Config.Text,
            accessoryPaths: [`Assets/Resources/Tools/${ID}.prefab`]
        })

        this.ToolMap[Class].push(ID)

        return ID
    }
}

export const Registry = new InternalRegistry()