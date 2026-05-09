import { Airship } from "@Easy/Core/Shared/Airship";
import Pickaxe from "./Tools/Pickaxe";
import { ItemStack } from "@Easy/Core/Shared/Inventory/ItemStack";
import { Tool } from "./Tools/Tool";
import { Mouse } from "@Easy/Core/Shared/UserInput";
import { Registry } from "Code/Shared/Common/Registry";
import { Data, DataTemplate } from "Code/Shared/Core/Data";
import Link from "@inkyaker/DualLink/Code";
import WorldManager from "Code/Shared/Core/WorldManager";
import Placable from "./Tools/Placable";
import SelectionBox from "./Utility/SelectionBox";
import Globals from "./Utility/Globals";
import UI from "./UI";

const ToolClasses = {
    Pickaxe: Globals.Get().ToolBehaviors.GetAirshipComponent<Pickaxe>(),
    Placable: Globals.Get().ToolBehaviors.GetAirshipComponent<Placable>(),
} as { [Index: string]: Tool }

export default class ToolManager extends AirshipSingleton {
    public World: VoxelWorld
    private Link: Link<DataTemplate>
    private LastEquipped: ItemStack | undefined

    @Client()
    override Start() {
        this.World = WorldManager.Get().World
        this.Link = Data.LocalData().expect()

        Airship.Inventory.ObserveLocalHeldItem((Stack) => {
            const ID = Stack && Stack.itemType
            const LastID = this.LastEquipped && this.LastEquipped.itemType

            if (LastID) {
                this.MouseEvent("Up")
                this.RunToolFunction(LastID, "OnUnequip")
            }

            if (ID) {
                this.RunToolFunction(ID, "OnEquip", Stack)
            } else if (LastID) {
                SelectionBox.SetActive(false)
            }

            this.LastEquipped = Stack
        })

        Mouse.onLeftDown.Connect(() => {
            if (!(GameObject.FindGameObjectWithTag("UIContainer").GetAirshipComponent<UI>() as UI).ShopOpen) {
                this.MouseEvent("Down")
            }
        })
        Mouse.onLeftUp.Connect(() => this.MouseEvent("Up"))

        this.BindData(`Upgrades/Pickaxe/Range`, (Value: number) => (ToolClasses["Pickaxe"] as Pickaxe).Range = Value)
        this.BindData(`Upgrades/Pickaxe/Speed`, (Value: number) => (ToolClasses["Pickaxe"] as Pickaxe).Speed = Value)
    }

    public BindData(Path: string, Execute: (Value: any) => void) {
        this.Link.GetChanged(Path).Connect(Execute)
    }

    public MouseEvent(Type: "Up" | "Down") {
        const Tool = this.LastEquipped && this.LastEquipped.itemType

        if (Tool) {
            this.RunToolFunction(Tool, `OnMouse${Type}`)
        }
    }

    public IDToType(ToolID: string) {
        let Type: string | undefined = undefined

        for (const [Index, Value] of pairs(Registry.ToolMap)) {
            if (Value.find((v, i) => {
                return v === ToolID
            })) {
                Type = Index
            }
        }

        return Type
    }

    public RunToolFunction(ToolID: string, Function: "OnMouseDown" | "OnMouseUp" | "OnEquip" | "OnUnequip" | "OnUpdate", InputVariable?: VoxelWorld|ItemStack) {
        const Type = this.IDToType(ToolID)
        assert(Type, `Player holding invalid weapon type ${ToolID}?`)

        let Component: Tool | undefined = ToolClasses[Type]

        if (Component) {
            Component[Function](InputVariable as VoxelWorld & ItemStack)
        }
    }

    Update() {
        let Held = ""

        if (this.LastEquipped) {
            const Type = this.IDToType(this.LastEquipped.itemType)
            
            this.RunToolFunction(this.LastEquipped.itemType, "OnUpdate", this.World)

            if (Type) { Held = Type }
        }
        
        const Viewmodel = Airship.Characters.viewmodel
        if (!Viewmodel) { return }

        for (const [Index] of pairs(Registry.ToolMap)) {
            if (Index as unknown as string === "None") { continue }
            const Animator = Viewmodel.anim

            if (Animator.isActiveAndEnabled) {
                Animator.SetBool(`${Index}Out`, Held === Index)
            }
        }
    }
}