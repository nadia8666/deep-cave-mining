import { Platform } from "@Easy/Core/Shared/Airship";
import { AirshipServerAccessMode } from "@Easy/Core/Shared/Airship/Types/AirshipServerManager";
import { Asset } from "@Easy/Core/Shared/Asset";
import { GameCoordinatorServers } from "@Easy/Core/Shared/TypePackages/game-coordinator-types";
import { Mouse } from "@Easy/Core/Shared/UserInput";
import { Bin } from "@Easy/Core/Shared/Util/Bin";
import { Env, EnvStart } from "@NauticalNomads/EnvDecorator/Code";
import { MenuRemotes } from "CodeMenu/MenuRemotes";

@EnvStart(Env.Client)
export default class Serverlist extends AirshipSingleton {
    public ServersButton: Button
    public FriendsButton: Button
    public CreateButton: Button

    public Buttons: Button[] = []

    private ListDisplays: GameObject[] = []
    private Connections = new Bin()

    private ServerEntry = Asset.LoadAsset("Assets/Resources/Menu/Prefabs/ServerEntry.prefab")
    public ServerHolder: GameObject
    public EntryScaler: RectTransform

    public ServerListUI: GameObject
    public CreateServerUI: GameObject

    public PrivateBtn: Button
    public FriendsBtn: Button
    public OpenBtn: Button
    public CreateBtn: Button

    public StartClient() {
        Mouse.AddUnlocker()

        let AccessMode: AirshipServerAccessMode = AirshipServerAccessMode.CLOSED

        this.ServerListUI.SetActive(false)
        this.CreateServerUI.SetActive(false)

        this.ServersButton.onClick.Connect(() => {
            const [Success] = pcall(() => {
                const List = Platform.Client.ServerManager.GetServerList().expect()

                this.DisplayList(List.entries)
            })

            if (!Success) {
                this.DisplayList([])
            }
        })

        this.FriendsButton.onClick.Connect(() => {
            const [Success] = pcall(() => {
                const List = Platform.Client.ServerManager.GetFriendServers().expect()

                this.DisplayList(List.entries)
            })

            if (!Success) {
                this.DisplayList([])
            }
        })

        this.CreateButton.onClick.Connect(() => {
            this.ServerListUI.SetActive(false)
            this.CreateServerUI.SetActive(true)
        })

        this.PrivateBtn.onClick.Connect(() => {
            AccessMode = AirshipServerAccessMode.CLOSED

            this.PrivateBtn.transform.FindChild("Outline").gameObject.SetActive(true)
            this.FriendsBtn.transform.FindChild("Outline").gameObject.SetActive(false)
            this.OpenBtn.transform.FindChild("Outline").gameObject.SetActive(false)
        })

        this.FriendsBtn.onClick.Connect(() => {
            AccessMode = AirshipServerAccessMode.FRIENDS_ONLY

            this.PrivateBtn.transform.FindChild("Outline").gameObject.SetActive(false)
            this.FriendsBtn.transform.FindChild("Outline").gameObject.SetActive(true)
            this.OpenBtn.transform.FindChild("Outline").gameObject.SetActive(false)
        })

        this.OpenBtn.onClick.Connect(() => {
            AccessMode = AirshipServerAccessMode.OPEN

            this.PrivateBtn.transform.FindChild("Outline").gameObject.SetActive(false)
            this.FriendsBtn.transform.FindChild("Outline").gameObject.SetActive(false)
            this.OpenBtn.transform.FindChild("Outline").gameObject.SetActive(true)
        })

        this.CreateBtn.onClick.Connect(() => {
            MenuRemotes.CreateServer.client.FireServer(AccessMode)
        })

        const [Success] = pcall(() => {
            const List = Platform.Client.ServerManager.GetServerList().expect()

            this.DisplayList(List.entries)
        })

        if (!Success) {
            this.DisplayList([])
        }
    }

    public DisplayList(Values: GameCoordinatorServers.PublicServerData[]) {
        for (const [_, UI] of pairs(this.ListDisplays)) {
            Destroy(UI)
        }
        this.ListDisplays.clear()
        this.Connections.Clean()
        this.Buttons.clear()

        for (const [Rank, Server] of pairs(Values)) {
            const UI = Instantiate(this.ServerEntry)
            const Transform = UI.transform as RectTransform
            UI.transform.SetParent(this.ServerHolder.transform)

            Transform.localScale = new Vector3(1, 1, 1)

            Transform.FindChild("Rank").GetComponent<TextMeshProUGUI>().text = `${Rank}.`
            Transform.FindChild("ServerName").GetComponent<TextMeshProUGUI>().text = `${Server.name}`
            Transform.FindChild("PlayerCount").GetComponent<TextMeshProUGUI>().text = `${Server.playerCount}/${Server.maxPlayers}`

            this.Connections.Add(Transform.FindChild("Button").GetComponent<Button>().onClick.Connect(() => {
                MenuRemotes.JoinServer.client.FireServer(Server.serverId)
            }))

            this.Buttons.push(Transform.FindChild("Button").GetComponent<Button>())

            this.ListDisplays.push(UI)
        }

        this.ServerListUI.SetActive(true)
        this.CreateServerUI.SetActive(false)
    }
}