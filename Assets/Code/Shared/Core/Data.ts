import Link from "@inkyaker/DualLink/Code";
import { Registry } from "../Common/Registry";
import { Player } from "@Easy/Core/Shared/Player/Player";
import { Game } from "@Easy/Core/Shared/Game";
import { Airship } from "@Easy/Core/Shared/Airship";

export const DataTemplate = {
    Resources: {
        Lead: 0,

        Copper: 0,
        Zinc: 0,

        Iron: 0,
        Tungsten: 0,

        Gold: 0,
        Tin: 0,

        Platinum: 0,
    },
    Upgrades: {
        Pickaxe: {
            Speed: 1,
            Range: 5,
            VeinSize: 0,
            OreValue: 1,
            VoxelDamage: 1,
        },

        Player: {
            Flashlight: 0,
            FlashlightRadius: 1,
        }
    }
}

export type DataTemplate = typeof DataTemplate

export type DataLink = Link<DataTemplate>

class PlayerDataContainer {
    public Lock: Map<Player, boolean> = new Map()
    public Players: Map<Player, DataLink> = new Map()
    public ReadQueue: Array<[Player, (Link: DataLink) => void, (Error: string) => void]> = []
    public Ticking: boolean = false

    constructor() {
        Airship.Players.ObservePlayers((Player) => {
            const Data = this.GetData(Player).expect()

            return () => {
                Data.Destroy()

                this.Players.delete(Player)
            }
        })
    }

    public Tick() {
        if (this.Ticking) { return }
        this.Ticking = true

        for (const [Index, Info] of pairs(this.ReadQueue)) {
            const [Player, Resolve, Reject] = Info

            if (Player && Player.userId === "loading") {
                continue
            }

            if (this.Lock.get(Player)) {
                continue
            }
            this.Lock.set(Player, true)

            if (!Player.IsConnected()) {
                Reject("Player disconnected during load!")

                this.Lock.delete(Player);
                (this.ReadQueue as unknown as undefined[])[Index - 1] = undefined

                continue
            }

            let Data = this.Players.get(Player)

            if (!Data) {
                Data = new Link(`PlayerData${Player.userId}`, DataTemplate, {
                    PlayersToUpdate: [Player],
                    AllowUpdateFrom: [Player]
                })

                this.Players.set(Player, Data)
            }

            this.Lock.delete(Player);
            (this.ReadQueue as unknown as undefined[])[Index - 1] = undefined
            Resolve(Data)
        }

        this.Ticking = false
    }

    public GetFromQueue(Player: Player, Resolve: (Value: DataLink) => void, Reject: (Error: string) => void) {
        const Index = this.ReadQueue.push([Player, Resolve, Reject])

        // Keep thread alive
        while (this.ReadQueue[Index-1]) { task.wait() }
    }

    public GetData(Player: Player) {
        return new Promise<DataLink>((Resolve, Reject) => {
            const ExistingData = this.Players.get(Player)

            if (ExistingData) {
                Resolve(ExistingData)
            } else {
                this.GetFromQueue(Player, Resolve, Reject)
            }
        })
    }

    public LocalData() {
        if (!Game.IsClient() && Game.IsServer()) { error(`This method cannot run on the server!`) }

        return this.GetData(Game.localPlayer)
    }
}

export const Data = new PlayerDataContainer()