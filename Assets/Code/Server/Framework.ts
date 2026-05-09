import WorldManager from "../Shared/Core/WorldManager";
import { Player } from "@Easy/Core/Shared/Player/Player";
import { Registry } from "Code/Shared/Common/Registry";
import { ItemStack } from "@Easy/Core/Shared/Inventory/ItemStack";
import { Data, DataTemplate } from "Code/Shared/Core/Data";
import { Remotes } from "Code/Shared/Core/Remotes";
import { Asset } from "@Easy/Core/Shared/Asset";
import CharacterSoundSource from "Code/Components/CharacterSoundSource";
import DoorComponent from "Code/Components/DoorComponent";
import { Airship, Platform } from "@Easy/Core/Shared/Airship";
import Character from "@Easy/Core/Shared/Character/Character";
import CharacterSpawner from "./CharacterSpawner";
import { Game } from "@Easy/Core/Shared/Game";
import { Bin } from "@Easy/Core/Shared/Util/Bin";
import CharacterAssetComponent from "Code/Components/CharacterAssetComponent";

export default class Framework extends AirshipSingleton {
    @Server()
    public GetPlayersInElevator() {
        const [Min, Max] = [new Vector3(6, 0, -4), new Vector3(11, 6, 3)]
        const Tracked: Character[] = []

        for (const [Character] of pairs(Airship.Characters.GetCharacters())) {
            const Pos = Character.transform.position

            if (Pos.x >= Min.x && Pos.y >= Min.y && Pos.z >= Min.z && Pos.x <= Max.x && Pos.y <= Max.y && Pos.z <= Max.z) {
                Tracked.push(Character)
            }
        }

        return Tracked
    }

    @Server()
    public RefreshWorld() {
        const Generator = WorldManager.Get()
        Generator.HasGenerated = false

        const Door = GameObject.FindGameObjectWithTag("MainDoor")
        const Component = Door.GetAirshipComponent<DoorComponent>()
        if (!Component) { warn(`Unable to find door component!`) }

        if (Component) {
            Component.OpenedProgress = 0
            Component.OnChange()
        }

        Remotes.Replication.UpdateDoorState.server.FireAllClients(0)

        for (const [_, Player] of pairs(Airship.Players.GetPlayers())) {
            CharacterSpawner.Get().LoadCharacter(Player)
        }

        CharacterSpawner.Get().RefreshRegisteredMap()

        Remotes.Voxel.ClearWorld.server.FireAllClients()
        Generator.GenerateLevel()

        if (Component) {
            Component.OpenedProgress = 1
            Component.OnChange()
        }

        Remotes.Replication.UpdateDoorState.server.FireAllClients(1)

        while (this.GetPlayersInElevator().size() > 0) {
            task.wait(.1)
        }

        while (this.GetPlayersInElevator().size() < Airship.Characters.GetCharacters().size()) {
            task.wait(.1)
        }

        // End server loop if there are no characters remaining (game over)
        if (this.GetPlayersInElevator().size() <= 0) {
            return
        }

        this.RefreshWorld()
    }

    public IsListed = false
    @Server()
    public ListServer(Name: string) {
        if (Game.IsEditor()) { return }

        if (!this.IsListed) {
            this.IsListed = true
            
            const [Listed] = Platform.Server.ServerManager.ListServer({
                name: Name
            }).awaitStatus()
            
            this.IsListed = Listed === "Resolved" ? true : false
        }
    }

    @Server()
    public Delist() {
        if (Game.IsEditor()) { return }

        if (this.IsListed) {
            Platform.Server.ServerManager.DelistServer()
        }
    }

    @Server()
    public OnLoaded() {
        const Generator = WorldManager.Get()
        Generator.BindEvents()

        Remotes.Pickaxe.Mine.server.OnClientEvent((Player, Position) => {
            print("Hello My Name Is Mining")
            //const Source = Player.character?.gameObject.GetAirshipComponentInChildren<CharacterSoundSource>()

            //if (Source) {
            //    Source.HitSound.Play()
            //}

            const ToMine: Vector3[] = typeOf(Position) === "table" ? Position as Vector3[] : [Position as Vector3]
            const Link = Data.GetData(Player).expect()
            print("data is gGet")
            const Damage = Link.Data.Upgrades.Pickaxe.VoxelDamage
            const Value = Link.Data.Upgrades.Pickaxe.OreValue

            for (const [_, Position] of pairs(ToMine)) {
                //Source ? Source.BreakSound : undefined
                task.spawn(() => {
                    const [Resource, Item] = Generator.BreakBlock(Position, undefined, Damage)

                    if (Resource) {
                        this.GiveRewards(Player, Resource, Value)
                    }

                    if (Item) {
                        this.GiveItem(Player, Item, 1)
                    }
                })
            }
        })

        Remotes.Shop.BuyItem.server.OnClientEvent((Player, ItemName, Amount) => this.GiveItem(Player, ItemName, Amount))

        Remotes.Placable.PlaceItem.server.OnClientEvent((Player, ItemID, Position) => {
            const Character = Player.character
            if (!Character) { return }

            const Inventory = Character.inventory
            if (!Inventory) { return }

            if (Generator.World.GetVoxelAt(Position) !== 0) { return }

            const Prefab = Asset.LoadAssetIfExists(`Assets/Resources/Placable/${ItemID}.prefab`)
            const InventorySlot = Inventory.FindSlotWithItemType(ItemID)

            if (Prefab && InventorySlot !== undefined) {
                const Item = Inventory.GetItem(InventorySlot)
                if (!Item) { return }

                const NewAmount = Item.amount - 1
                if (NewAmount <= 0) {
                    Inventory.SetItem(InventorySlot, undefined)
                    Item.Destroy()
                } else {
                    Item.SetAmount(NewAmount)
                }

                //let [FacingDirection, FacingDot] = [Vector3.forward, -1]
                //let Directions = [Vector3.left, Vector3.right, Vector3.forward, Vector3.back]
                //let TargetDirection = Position.sub(Character.transform.position).normalized

                //for (const [_, Direction] of pairs(Directions)) {
                //    const Dot = Direction.Dot(TargetDirection)

                //    if (Dot > 0 && Dot > FacingDot) {
                //        FacingDirection = Direction
                //        FacingDot = Dot
                //    }
                //}

                Generator.WriteVoxel(Position, Generator.NumID({ ID: `@Inkyaker/Prefabs:${ItemID}`, Rarity: 0 }))

                // not good. TODO: make good
                while (!Generator.World.GetPrefabAt(Position)) { task.wait() }

                const Model = Generator.World.GetPrefabAt(Position)

                if (Model) {
                    if (ItemID === "GroundLantern") {
                        Model.transform.FindChild("Light").gameObject.SetActive(true)
                    }

                    if (ItemID.find("Strut")) {
                        /*
                         print(FacingDirection)
 
                         // yup this is also not good
                         Model.transform.rotation = Quaternion.Euler(0, 
                             FacingDirection === Vector3.forward ? 0 :
                             FacingDirection === Vector3.back ? 180 :
                             FacingDirection === Vector3.left ? -90 : 90
                             , 0)
                         */
                    }
                }
            }
        })

        Remotes.Player.FallDamage.server.OnClientEvent((Player, Damage) => {
            if (Damage <= 0) { return }

            Player.character?.InflictDamage(Damage)
        })

        Remotes.Player.Heal.server.OnClientEvent((Player) => {
            Airship.Damage.Heal(Player.character!.gameObject, 2.5)
        })

        Remotes.Replication.InstanceStarterObjects.server.OnClientEvent((Player) => {
            this.ReloadLightData(Player)
        })

        Remotes.Replication.UpdateDoorState.server.OnClientEvent((Player, _) => {
            const Door = GameObject.FindGameObjectWithTag("MainDoor")
            while (!Door.GetAirshipComponent<DoorComponent>()) { task.wait(.25) }
            const Component = Door.GetAirshipComponent<DoorComponent>()!
        
            Remotes.Replication.UpdateDoorState.server.FireClient(Player, Component.OpenedProgress)
        })

        this.RefreshWorld()
    }

    @Server()
    public BindConnections(Connections: Bin, Player: Player) {
        const Link = Data.GetData(Player).expect()
        Connections.Add(Link.GetChanged("Upgrades/Player/Flashlight").Connect((_, ChangeCompleted) => {
            ChangeCompleted.await()

            this.ReloadLightData(Player)
        }))

        Connections.Add(Link.GetChanged("Upgrades/Player/FlashlightRadius").Connect((_, ChangeCompleted) => {
            ChangeCompleted.await()

            this.ReloadLightData(Player)
        }))
    }

    @Server()
    public GiveItem(Player: Player, ItemName: keyof typeof Registry["Items"], Amount: number) {
        const Inventory = Player.character?.inventory

        if (Inventory) {
            const ExistingStack = Inventory.FindMergeableSlotWithItemType(ItemName, Amount)
            const Slot = ExistingStack !== undefined ? Inventory.GetItem(ExistingStack) : undefined

            if (Slot) {
                Slot.SetAmount(Slot.amount + Amount)
            } else {
                Inventory.AddItem(new ItemStack(Registry.Items[ItemName], Amount))
            }
        }
    }

    @Server()
    public ReloadLightData(Player: Player) {
        const Character = Player.character
        if (!Character) { return }

        while (!Character.gameObject.GetAirshipComponent<CharacterAssetComponent>()) { task.wait(.1) }

        const Light = Character.transform.FindChild("PlayerLight").GetComponent<NetworkIdentity>()
        if (!Light) { return }

        const Link = Data.GetData(Player).expect()
        Remotes.Replication.SetLightStrength.server.FireAllClients(Light.netId, Link.Data.Upgrades.Player.Flashlight, Link.Data.Upgrades.Player.FlashlightRadius)
    }

    @Server()
    public LoadInitialItems(Player: Player) {
        while (!Player.character!.inventory) { task.wait() }
        Player.character!.inventory.AddItem(new ItemStack(Registry.Items.DefaultPickaxe))

        task.spawn(() => {
            const Link = Data.GetData(Player).expect()

            this.ReloadLightData(Player)
        })
    }

    @Server()
    public GiveRewards(Player: Player, RewardType: keyof DataTemplate["Resources"], Amount: number = 1) {
        const Link = Data.GetData(Player).expect()

        Link.SetValue(`Resources/${RewardType}`, Link.Data.Resources[RewardType] + Amount)
    }

    @Server()
    override Update() {
        Data.Tick()
        
        for (const [_, Link] of pairs(Data.Players)) {
            Link.PrepareReplicate()
        }
    }
}