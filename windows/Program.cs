using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace DXTerrain;

internal static class Program
{
    [STAThread]
    static int Main(string[] args)
    {
        ApplicationConfiguration.Initialize();
        if (args.Contains("--self-test")) return MainWindow.SelfTest();
        Application.Run(new MainWindow());
        return 0;
    }
}

internal sealed class MainWindow : Form
{
    const string Page = "https://terrain.example/index.html";
    static readonly HttpClient Http = new(new HttpClientHandler { AllowAutoRedirect = false })
        { Timeout = TimeSpan.FromSeconds(30), MaxResponseContentBufferSize = 1048576 };
    static readonly string Root = Path.Combine(Environment.GetFolderPath(
        Environment.SpecialFolder.LocalApplicationData), "DX Terrain");
    readonly WebView2 web = new() { Dock = DockStyle.Fill };

    internal MainWindow()
    {
        Text = "DX Terrain";
        Icon = System.Drawing.Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        AutoScaleMode = AutoScaleMode.Dpi;
        StartPosition = FormStartPosition.CenterScreen;
        MinimumSize = new Size(440, 510);
        var area = Screen.PrimaryScreen!.WorkingArea;
        Size = new Size(Math.Min(area.Width - 40, 1220), Math.Min(area.Height - 60, 1030));
        Controls.Add(web);
        Shown += Start;
    }

    async void Start(object? sender, EventArgs e)
    {
        try
        {
            Directory.CreateDirectory(Root);
            var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Root,"WebView"));
            await web.EnsureCoreWebView2Async(env);
            var core = web.CoreWebView2;
            core.SetVirtualHostNameToFolderMapping("terrain.example",
                Path.Combine(AppContext.BaseDirectory,"www"), CoreWebView2HostResourceAccessKind.Deny);
            core.NavigationStarting += (_, a) => a.Cancel = a.Uri != Page;
            core.NewWindowRequested += (_, a) => a.Handled = true;
            core.PermissionRequested += (_, a) => a.State = CoreWebView2PermissionState.Deny;
            core.WebMessageReceived += Receive;
            core.Navigate(Page);
        }
        catch(Exception ex)
        {
            MessageBox.Show("DX Terrain requires Microsoft Edge WebView2 Runtime.\n"+ex.Message,Text);
            Close();
        }
    }

    static void Write(string file, byte[] bytes)
    {
        string tmp = file + "." + Guid.NewGuid().ToString("N");
        try { File.WriteAllBytes(tmp,bytes); File.Move(tmp,file,true); }
        finally { File.Delete(tmp); }
    }

    static bool ValidKey(string key) => Regex.IsMatch(key, @"\A[0-9]{1,2}/[0-9]{1,5}/[0-9]{1,5}\z");
    static async Task<string> Tile(string key, bool offline)
    {
        if(!ValidKey(key)) throw new ArgumentException("Invalid map tile.");
        var dir = Directory.CreateDirectory(Path.Combine(Root,"Tiles"));
        string path = Path.Combine(dir.FullName,key.Replace('/','-')+".png");
        if(File.Exists(path)) return Convert.ToBase64String(await File.ReadAllBytesAsync(path));
        if(offline) throw new IOException("Missing local tile. Build terrain again while online.");
        var bytes = await Http.GetByteArrayAsync("https://s3.amazonaws.com/elevation-tiles-prod/terrarium/"+key+".png");
        if(bytes.Length < 24 || !bytes.Take(8).SequenceEqual(new byte[]{137,80,78,71,13,10,26,10}))
            throw new IOException("Invalid elevation tile.");
        Write(path,bytes);
        return Convert.ToBase64String(bytes);
    }

    async void Receive(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        if(e.Source != Page) return;
        int id = 0;
        string result="", error="";
        try
        {
            using var doc = JsonDocument.Parse(e.WebMessageAsJson);
            var msg=doc.RootElement;
            id=msg.GetProperty("id").GetInt32();
            var value=msg.GetProperty("value").GetString()!;
            var name=msg.GetProperty("name").GetString();
            switch(name)
            {
                case "tile": case "cached":
                    result=await Tile(value,name=="cached");
                    break;
                case "station" when value.Length<=512:
                    var path=Path.Combine(Root,"station.json");
                    if(value=="read") result=File.Exists(path)?File.ReadAllText(path):"";
                    else if(value=="") File.Delete(path);
                    else Write(path,System.Text.Encoding.UTF8.GetBytes(value));
                    break;
                case "saveCSV" when value.Length<=1000000 && value.StartsWith("true_deg,"):
                    // Yield before opening a modal dialog from a WebView2 callback.
                    await Task.Yield();
                    using(var save=new SaveFileDialog { Filter="CSV files|*.csv", FileName="DX-Horizon.csv" })
                        if(save.ShowDialog(this)==DialogResult.OK) File.WriteAllText(save.FileName,value);
                    break;
                default: throw new InvalidDataException("Unexpected request.");
            }
        }
        catch(Exception ex) { error=ex.Message; }
        if(!IsDisposed && !web.IsDisposed)
            web.CoreWebView2?.PostWebMessageAsJson(JsonSerializer.Serialize(new {id,result,error}));
    }

    internal static int SelfTest()
    {
        var page=File.ReadAllText(Path.Combine(AppContext.BaseDirectory,"www","index.html"));
        return page.Contains("nativeHandlers(window)") && ValidKey("14/1234/5678") &&
            !ValidKey("../file") && Directory.GetFiles(AppContext.BaseDirectory,"WebView2Loader.dll",SearchOption.AllDirectories).Length>0 ? 0 : 1;
    }
}
