import { Airship } from "@Easy/Core/Shared/Airship"
import { Asset } from "@Easy/Core/Shared/Asset"
import { Game } from "@Easy/Core/Shared/Game"
import AirshipInventoryUI from "@Easy/Core/Shared/Inventory/AirshipInventoryUI"
import { Keyboard, Mouse } from "@Easy/Core/Shared/UserInput"
import { PointerButtonSignal } from "@Easy/Core/Shared/UserInput/Drivers/Signals/PointerButtonSignal"
import { CanvasAPI, HoverState } from "@Easy/Core/Shared/Util/CanvasAPI"
import { Env, EnvStart } from "@NauticalNomads/EnvDecorator/Code"
import { LoadAsset } from "Code/Shared/Common/LoadAsset"
import { Registry } from "Code/Shared/Common/Registry"
import { Data, DataTemplate } from "Code/Shared/Core/Data"
import { Remotes } from "Code/Shared/Core/Remotes"
import WorldManager from "Code/Shared/Core/WorldManager"

@EnvStart(Env.Client) @AirshipComponentMenu("Client/UI")
export default class UI extends AirshipBehaviour {
    public Main: Canvas

    @Header("Resource List")
    public Resources: Image

    @Header("Shop")
    public Shop: Image
    public ShopItems: RectTransform
    public ShopUpgrades: RectTransform

    @Header("Depth")
    public Depth: TextMeshProUGUI
    public Danger: TextMeshProUGUI

    @Header("Objects")
    public DamageFrame: Image

    @Header("DO NOT TOUCH")
    public Buttons: Button[] = []

    public ResourceBindings = new Map<string, GameObject>()

    public ShopOpen = false
    public InventoryUI: AirshipInventoryUI

    public StartClient() {
        const Link = Data.LocalData().expect()
        // Resources
        for (const [Resource, Value] of pairs(Link.Data.Resources)) {
            const New = this.Resources.transform.FindChild(Resource).gameObject
            New.transform.SetParent(this.Resources.transform)

            const AltIcon = Asset.LoadAssetIfExists<Sprite>(`Assets/Resources/Resources/${Resource}.png.sprite`)
            if (AltIcon) {
                New.transform.FindChild("Icon").GetComponent<Image>().sprite = AltIcon
            }

            const Amount = New.transform.FindChild("Amount").GetComponent<TextMeshProUGUI>()
            Amount.text = `${Value}`

            Link.GetChanged(`Resources/${Resource}`).Connect((NewValue: number) => Amount.text = `${NewValue}`)

            this.ResourceBindings.set(Resource, New)
            New.transform.FindChild("Name").GetComponent<TextMeshProUGUI>().text = Resource

            CanvasAPI.OnHoverEvent(New, (State) => {
                if (State === HoverState.ENTER) {
                    New.transform.FindChild("Icon").gameObject.SetActive(false)
                    New.transform.FindChild("Name").gameObject.SetActive(true)
                } else {
                    New.transform.FindChild("Icon").gameObject.SetActive(true)
                    New.transform.FindChild("Name").gameObject.SetActive(false)
                }
            })
        }

        // Shop
        let StoredLock: (() => void) | undefined = undefined
        Keyboard.OnKeyDown(Key.F, () => {
            this.ShopOpen = !this.ShopOpen

            if (this.ShopOpen) {
                if (!StoredLock) {
                    StoredLock = Mouse.AddUnlocker()
                    Mouse.WarpCursorPosition(new Vector2(Screen.width / 2, Screen.height / 2))
                }

                Mouse.onLeftUp.Fire(new PointerButtonSignal(false, false))
            } else {
                if (StoredLock) {
                    StoredLock()
                    StoredLock = undefined
                }
            }

            this.Shop.gameObject.SetActive(this.ShopOpen)
        })

        task.spawn(() => {
            for (let [_, UpgradeDefinition] of pairs(Registry.Upgrades)) {
                let Properties = UpgradeDefinition.Properties
                this.RegisterUpgrade(Properties[0] as string, Properties[1] as string, Properties[2] as () => number, Properties[3] as keyof DataTemplate["Resources"], Properties[4] as () => number)
            }
        })

        task.spawn(() => {
            for (let [_, ShopDefinition] of pairs(Registry.ShopItems)) {
                let Properties = ShopDefinition.Properties
                this.RegisterItem(Properties[0] as keyof typeof Registry["Items"], Properties[1] as number, Properties[2] as keyof DataTemplate["Resources"], Properties[3] as number)
            }
        })

        Airship.Inventory.onInventoryOpened.Connect(() => {
            Mouse.onLeftUp.Fire(new PointerButtonSignal(false, false))

            if (this.ShopOpen) {
                if (StoredLock) {
                    StoredLock()
                    StoredLock = undefined
                }

                this.ShopOpen = false
                this.Shop.gameObject.SetActive(false)
            }
        })

        // Backpack
        task.spawn(() => {
            while (!Airship.Inventory.ui) { task.wait() }

            this.InventoryUI = Airship.Inventory.ui

            const ShopTile = Instantiate(LoadAsset("Assets/Resources/Prefabs/ShopTile.prefab"))
            ShopTile.transform.SetParent(this.InventoryUI.hotbarContent.transform)

            const HealthBar = Instantiate(LoadAsset("Assets/Resources/Prefabs/HealthBar.prefab"))
            HealthBar.transform.SetParent(this.InventoryUI.hotbarContent.parent)
            HealthBar.transform.localPosition = new Vector3(0, 112, 0)

            while (this.InventoryUI.hotbarContent.transform.GetChildCount() <= 8) { task.wait(.25) }
            ShopTile.transform.SetAsLastSibling()
        })
    }

    @Client()
    override FixedUpdate() {
        let [Depth, Danger] = [0, 0]

        const YPos = Game.localPlayer.character?.transform.position.y
        if (!YPos) { return }

        Depth = math.max(-math.floor(YPos), 0)
        Danger = WorldManager.Get().GetDanger(Game.localPlayer.character!.transform.position)

        this.Depth.text = `${Depth <= 0 ? 0 : Depth}m`
        this.Danger.text = `${math.floor(Danger * 100)}%`
    }

    public RegisterUpgrade(
        UpgradeName: string,
        UpgradePath: string,
        CostFormula: (CurrentLevel: number) => number,
        CostResource: keyof DataTemplate["Resources"],
        LevelFormula: (CurrentLevel: number) => number,
    ) {
        while (!this.ShopUpgrades.transform.FindChild(UpgradeName)) {
            task.wait(.25)
        }

        const New = this.ShopUpgrades.transform.FindChild(UpgradeName).gameObject

        const NameLabel = New.transform.FindChild("Name").GetComponent<TextMeshProUGUI>()
        const CostLabel = New.transform.FindChild("Cost").GetComponent<TextMeshProUGUI>()
        const LevelLabel = New.transform.FindChild("Level").GetComponent<TextMeshProUGUI>()
        const Button = New.transform.FindChild("Button").GetComponent<Button>()
        const Link = Data.LocalData().expect()
        let MaxLevel = false

        function Update() {
            const CurrentLevel = Link.GetFromPath<number>(UpgradePath)
            if (!MaxLevel && CostFormula(CurrentLevel) === -1) {
                MaxLevel = true
            }

            NameLabel.text = UpgradeName
            CostLabel.text = MaxLevel ? `MAX LEVEL` : `${CostFormula(CurrentLevel)} ${CostResource}`

            LevelLabel.text = MaxLevel ? `LV ${CurrentLevel}` : `LV ${CurrentLevel} -> ${LevelFormula(CurrentLevel)}`
        }

        Update()

        Link.GetChanged(UpgradePath).Connect((_, WhenSet) => {
            WhenSet.await()

            Update()
        })

        this.Buttons.push(Button)
        Button.onClick.Connect(() => {
            if (MaxLevel) { return }

            let CurrentLevel = Link.GetFromPath<number>(UpgradePath)
            const CurrentResource = Link.Data.Resources[CostResource]

            const Cost = CostFormula(CurrentLevel)

            if (CurrentResource < Cost) { return }

            Link.SetValue(`Resources/${CostResource}`, Link.Data.Resources[CostResource] - Cost)
            CurrentLevel = LevelFormula(CurrentLevel)

            Link.SetValue(UpgradePath, CurrentLevel)
        })
    }

    public RegisterItem(
        ItemName: keyof typeof Registry["Items"],
        Cost: number,
        CostResource: keyof DataTemplate["Resources"],
        Amount: number,
    ) {
        while (!this.ShopItems.transform.FindChild(ItemName)) {
            task.wait(.25)
        }

        const New = this.ShopItems.transform.FindChild(ItemName).gameObject
        const CostLabel = New.transform.FindChild("ItemCost").GetComponent<TextMeshProUGUI>()
        const CountLabel = New.transform.FindChild("Count").GetComponent<TextMeshProUGUI>()
        const Button = New.transform.FindChild("Button").GetComponent<Button>()
        const Link = Data.LocalData().expect()

        CountLabel.text = `${Amount}`
        CostLabel.text = `${Cost} ${CostResource}`

        this.Buttons.push(Button)
        Button.onClick.Connect(() => {
            const CurrentResource = Link.Data.Resources[CostResource]

            if (CurrentResource < Cost) { return }

            Link.SetValue(`Resources/${CostResource}`, Link.Data.Resources[CostResource] - Cost)
            Remotes.Shop.BuyItem.client.FireServer(ItemName, Amount)
        })
    }
}